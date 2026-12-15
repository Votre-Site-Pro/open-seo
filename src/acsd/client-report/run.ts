// ACSD - monthly client report: on the 3rd each enabled project's client gets
// last month's report by e-mail (from the Votre Site Pro mailbox, through the
// outbox + mailer). Runs from the 5-minute cron.
import { eq, like } from "drizzle-orm";
import { sortBy } from "remeda";
import { z } from "zod";
import { templateId } from "./templates";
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
import { previousMonth, reportMonthToSend, type ReportMonth } from "./month";
import { renderClientReport } from "./render";
import { renderClientReportSlides } from "./slides";
import {
  enabledProjectIds,
  getSettings,
  type ReportContents,
} from "./repository";

export async function appBaseUrl() {
  return (
    (await getOptionalEnvValue("BETTER_AUTH_URL")) ??
    "https://seo.votresitepro.be"
  ).replace(/\/$/, "");
}

const encoder = new TextEncoder();

/** Signature for the public web version: project + month (+ report). */
export async function viewSignature(
  projectId: string,
  month: string,
  contents: ReportContents | null = null,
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
      contents ? `${projectId}:${month}:${contents}` : `${projectId}:${month}`,
    ),
  );
  return Array.from(new Uint8Array(signature).slice(0, 16))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

/** `contents` picks one report; without it the page follows the settings. */
export async function viewUrl(
  projectId: string,
  month: string,
  contents: ReportContents | null = null,
) {
  const base = `${await appBaseUrl()}/api/acsd/client-report/view/${projectId}/${month}/${await viewSignature(projectId, month, contents)}`;
  return contents ? `${base}?report=${contents}` : base;
}

async function reportInputs(
  projectId: string,
  month: ReportMonth,
  override: ReportContents | null = null,
) {
  const [project] = await db
    .select({ id: projects.id, name: projects.name, domain: projects.domain })
    .from(projects)
    .where(eq(projects.id, projectId))
    .limit(1);
  if (!project?.domain) return null;
  const settings = await getSettings(projectId);
  const contents = override ?? settings.contents;
  const data = await buildProjectMonth(
    { id: project.id, domain: project.domain },
    month,
    contents,
  );
  if (!data) return null;
  const baseUrl = await appBaseUrl();
  return {
    month,
    data,
    language: settings.language,
    contents,
    baseUrl,
    clientLogoUrl: settings.logo
      ? `${baseUrl}/api/acsd/client-logo/${projectId}?v=${settings.logo.length}`
      : null,
    clientName: project.name,
  };
}

/** The e-mail for one project and month, or null when there is no Search
 *  Console data. It links to the full report (pages, PDF). */
export async function buildClientReport(projectId: string, month: ReportMonth) {
  const inputs = await reportInputs(projectId, month);
  if (!inputs) return null;
  return renderClientReport({
    ...inputs,
    webUrl: await viewUrl(projectId, month.month),
  });
}

/** The full report as landscape pages, for the web version and its PDF. */
export async function buildClientReportPages(
  projectId: string,
  month: ReportMonth,
  options: { contents?: ReportContents | null } = {},
) {
  const inputs = await reportInputs(projectId, month, options.contents);
  if (!inputs) return null;
  return renderClientReportSlides({
    ...inputs,
    printLabel:
      inputs.language === "en" ? "Download as PDF" : "Télécharger en PDF",
  });
}

export type SentReport = {
  sentAt: string;
  to: string[];
  contents: ReportContents;
  language: string;
};

const sentReportSchema = z.object({
  sentAt: z.string().optional(),
  to: z.array(z.string()).optional(),
  contents: z.string().optional(),
  language: z.string().optional(),
});

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Reports already sent for a project, newest first, with their links. */
export async function sentReports(projectId: string) {
  const rows = await db
    .select({ key: acsdMonitorState.key, value: acsdMonitorState.value })
    .from(acsdMonitorState)
    .where(like(acsdMonitorState.key, `client-report:%:${projectId}`));
  const reports = [];
  for (const row of rows) {
    const month = row.key.split(":")[1] ?? "";
    const parsed = sentReportSchema.safeParse(safeJson(row.value));
    if (!parsed.success) continue;
    const value = parsed.data;
    if (!value.sentAt) continue;
    reports.push({
      month,
      sentAt: value.sentAt,
      to: value.to ?? [],
      contents: templateId(value.contents),
      language: value.language ?? "fr",
      url: await viewUrl(projectId, month, templateId(value.contents)),
    });
  }
  return sortBy(reports, [(report) => report.month, "desc"]);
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

export async function runClientReports(now: Date) {
  const month = reportMonthToSend(now);
  if (!month) return { sent: 0 };
  let sent = 0;
  for (const projectId of await enabledProjectIds()) {
    const stateKey = `client-report:${month.month}:${projectId}`;
    if (await readState(stateKey)) continue;
    const settings = await getSettings(projectId);
    if (settings.emails.length === 0) continue;
    // Claim first: a crash mid-run must not send twice.
    await writeState(stateKey, { startedAt: now.toISOString() });
    try {
      const report = await buildClientReport(projectId, month);
      if (!report) {
        await writeState(stateKey, { skipped: "no Search Console data" });
        continue;
      }
      await queueEmail(settings.emails.join(", "), report);
      await writeState(stateKey, {
        sentAt: new Date().toISOString(),
        to: settings.emails,
        contents: settings.contents,
        language: settings.language,
      } satisfies SentReport);
      sent++;
    } catch (error) {
      if (
        !(error instanceof GscNotConnectedError) &&
        !isExpectedGrantFailure(error)
      )
        console.error(`[acsd-client-report] ${projectId}:`, error);
      await writeState(stateKey, { failed: String(error) });
    }
  }
  if (sent) console.log(`[acsd-client-report] ${month.month}: ${sent} queued`);
  return { sent };
}

/** Last month's report, for the settings page preview and test e-mail. */
export function lastMonth() {
  return previousMonth(new Date());
}
