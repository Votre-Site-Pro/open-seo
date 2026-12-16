// ACSD - scheduled client reports: each schedule (template, weekly or monthly,
// day, language, addresses) sends the client the last period's report by
// e-mail from the Votre Site Pro mailbox, through the outbox + mailer. Runs
// from the 5-minute cron.
import { and, eq, gte, lt } from "drizzle-orm";
import { sortBy } from "remeda";
import { z } from "zod";
import { db } from "@/db";
import { acsdMonitorState, acsdOutbox } from "@/db/acsd.schema";
import { projects } from "@/db/schema";
import { readState, writeState } from "@/acsd/monitor/store";
import {
  GscNotConnectedError,
  isExpectedGrantFailure,
} from "@/server/features/gsc/services/GscService";
import {
  getOptionalEnvValue,
  getRequiredEnvValue,
} from "@/server/lib/runtime-env";
import { buildProjectMonth } from "./content";
import { duePeriod, type ReportMonth } from "./period";
import { renderClientReport, type ReportLanguage } from "./render";
import { getSettings } from "./repository";
import { enabledSchedules, listSchedules, type Schedule } from "./schedules";
import { renderClientReportSlides } from "./slides";
import type { TemplateId } from "./templates";

export type ReportOptions = { template: TemplateId; language: ReportLanguage };

export async function appBaseUrl() {
  return (
    (await getOptionalEnvValue("BETTER_AUTH_URL")) ??
    "https://seo.votresitepro.be"
  ).replace(/\/$/, "");
}

const encoder = new TextEncoder();

/** Signature for the public web version: project, period, template, language. */
export async function viewSignature(
  projectId: string,
  periodKey: string,
  options: ReportOptions,
) {
  const secret = await getRequiredEnvValue("BETTER_AUTH_SECRET");
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(`acsd-client-report:${secret}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(
      `${projectId}:${periodKey}:${options.template}:${options.language}`,
    ),
  );
  return Array.from(new Uint8Array(signature).slice(0, 16))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function viewUrl(
  projectId: string,
  periodKey: string,
  options: ReportOptions,
) {
  const signature = await viewSignature(projectId, periodKey, options);
  return `${await appBaseUrl()}/api/acsd/client-report/view/${projectId}/${periodKey}/${signature}?report=${options.template}&lang=${options.language}`;
}

async function reportInputs(
  projectId: string,
  period: ReportMonth,
  options: ReportOptions,
) {
  const [project] = await db
    .select({ id: projects.id, name: projects.name, domain: projects.domain })
    .from(projects)
    .where(eq(projects.id, projectId))
    .limit(1);
  if (!project?.domain) return null;
  const settings = await getSettings(projectId);
  const data = await buildProjectMonth(
    { id: project.id, domain: project.domain },
    period,
    options.template,
  );
  if (!data) return null;
  const baseUrl = await appBaseUrl();
  return {
    month: period,
    data,
    language: options.language,
    contents: options.template,
    baseUrl,
    clientLogoUrl: settings.logo
      ? `${baseUrl}/api/acsd/client-logo/${projectId}?v=${settings.logo.length}`
      : null,
    clientName: project.name,
  };
}

/** The e-mail for one project and period, or null when there is no Search
 *  Console data. It links to the full report (pages, PDF). */
export async function buildClientReport(
  projectId: string,
  period: ReportMonth,
  options: ReportOptions,
) {
  const inputs = await reportInputs(projectId, period, options);
  if (!inputs) return null;
  return renderClientReport({
    ...inputs,
    webUrl: await viewUrl(projectId, period.month, options),
  });
}

/** The full report as landscape pages, for the web version and its PDF. */
export async function buildClientReportPages(
  projectId: string,
  period: ReportMonth,
  options: ReportOptions,
) {
  const inputs = await reportInputs(projectId, period, options);
  if (!inputs) return null;
  return renderClientReportSlides({
    ...inputs,
    printLabel:
      options.language === "en" ? "Download as PDF" : "Télécharger en PDF",
  });
}

const sentSchema = z.object({
  sentAt: z.string(),
  to: z.array(z.string()),
  periodKey: z.string(),
});

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

const stateKey = (scheduleId: string, periodKey: string) =>
  `client-report:${scheduleId}:${periodKey}`;

/** Reports already sent for a project, newest first, with their links. */
export async function sentReports(projectId: string) {
  const reports = [];
  for (const schedule of await listSchedules(projectId)) {
    const rows = await db
      .select({ value: acsdMonitorState.value })
      .from(acsdMonitorState)
      // A key range, not LIKE: D1 refuses LIKE patterns over 50 characters.
      .where(
        and(
          gte(acsdMonitorState.key, stateKey(schedule.id, "")),
          lt(acsdMonitorState.key, stateKey(schedule.id, "\uffff")),
        ),
      );
    for (const row of rows) {
      const parsed = sentSchema.safeParse(safeJson(row.value));
      if (!parsed.success) continue;
      reports.push({
        ...parsed.data,
        scheduleId: schedule.id,
        template: schedule.template,
        frequency: schedule.frequency,
        day: schedule.day,
        language: schedule.language,
        url: await viewUrl(projectId, parsed.data.periodKey, schedule),
      });
    }
  }
  return sortBy(reports, [(report) => report.sentAt, "desc"]);
}

export async function queueEmail(
  toEmail: string,
  email: { subject: string; text: string; html: string },
) {
  await db.insert(acsdOutbox).values({
    id: crypto.randomUUID(),
    toEmail,
    ...email,
    createdAt: new Date().toISOString(),
  });
}

async function sendScheduled(schedule: Schedule, now: Date) {
  const period = duePeriod(schedule, now);
  if (!period || schedule.emails.length === 0) return false;
  const key = stateKey(schedule.id, period.month);
  if (await readState(key)) return false;
  // Claim first: a crash mid-run must not send twice.
  await writeState(key, { startedAt: now.toISOString() });
  try {
    const report = await buildClientReport(schedule.projectId, period, {
      template: schedule.template,
      language: schedule.language,
    });
    if (!report) {
      await writeState(key, { skipped: "no Search Console data" });
      return false;
    }
    await queueEmail(schedule.emails.join(", "), report);
    await writeState(key, {
      sentAt: new Date().toISOString(),
      to: schedule.emails,
      periodKey: period.month,
    } satisfies z.infer<typeof sentSchema>);
    return true;
  } catch (error) {
    if (
      !(error instanceof GscNotConnectedError) &&
      !isExpectedGrantFailure(error)
    )
      console.error(`[acsd-client-report] ${schedule.id}:`, error);
    await writeState(key, { failed: String(error) });
    return false;
  }
}

export async function runClientReports(now: Date) {
  let sent = 0;
  for (const schedule of await enabledSchedules()) {
    if (await sendScheduled(schedule, now)) sent++;
  }
  if (sent) console.log(`[acsd-client-report] ${sent} queued`);
  return { sent };
}
