// ACSD - Votre Site Pro weekly e-mail to the team: every Monday morning each
// user gets one e-mail with the projects they can open (Search Console week,
// movers, leads, health score). Runs from the 5-minute cron; the mailer
// container sends what lands in the outbox.
import { sortBy } from "remeda";
import { db } from "@/db";
import { acsdOutbox } from "@/db/acsd.schema";
import { user } from "@/db/schema";
import { readState, writeState, monitoredProjects } from "@/acsd/monitor/store";
import { AuthRepository } from "@/server/auth/repositories/AuthRepository";
import {
  GscNotConnectedError,
  isExpectedGrantFailure,
} from "@/server/features/gsc/services/GscService";
import { getAccessibleProject } from "@/server/features/projects/services/projects";
import { getOptionalEnvValue } from "@/server/lib/runtime-env";
import { isGuestEmail } from "@/shared/guest-account";
import { buildProjectWeek, type ProjectWeek } from "./content";
import type { WeeklyEmailWeek } from "./week";
import { renderWeeklyEmail } from "./render";
import { SEND_HOUR_UTC, weeklyEmailWeek } from "./week";

// Off since 15 Dec 2026 (see ACSD-CHANGES.md); kept for the preview route.
// oxlint-disable-next-line no-unused-vars
async function runWeeklyEmail(now: Date) {
  const week = weeklyEmailWeek(now);
  if (!week) return { sent: 0, skipped: "outside send window" };
  const stateKey = `weekly-email:${week.weekStart}`;
  if (await readState(stateKey)) return { sent: 0, skipped: "already sent" };
  // Claim the week first: a crash mid-run must not send twice.
  await writeState(stateKey, { startedAt: now.toISOString() });

  const baseUrl = await appBaseUrl();
  const weeks = await buildAllProjectWeeks(week);
  let sent = 0;
  for (const person of await db
    .select({ id: user.id, email: user.email })
    .from(user)) {
    if (isGuestEmail(person.email)) continue;
    const projects = await projectsFor(person.id, weeks);
    if (projects.length === 0) continue;
    await queueEmail(
      person.email,
      renderWeeklyEmail({ week, projects, baseUrl }),
    );
    sent++;
  }
  await writeState(stateKey, { sentAt: new Date().toISOString(), sent });
  console.log(`[acsd-weekly] ${week.weekStart}: ${sent} e-mails queued`);
  return { sent };
}

/** This week's e-mail for one signed-in user, for the preview page; `send`
 *  also queues it to that user's own address. */
export async function previewWeeklyEmail(
  person: { id: string; email: string },
  send: boolean,
) {
  const week = weeklyEmailWeek(lastMondayMorning(new Date()));
  if (!week) return null;
  const projects = await projectsFor(
    person.id,
    await buildAllProjectWeeks(week),
  );
  const email = renderWeeklyEmail({
    week,
    projects,
    baseUrl: await appBaseUrl(),
  });
  if (send) await queueEmail(person.email, email);
  return email;
}

async function appBaseUrl() {
  return (
    (await getOptionalEnvValue("BETTER_AUTH_URL")) ??
    "https://seo.votresitepro.be"
  ).replace(/\/$/, "");
}

// Each project's week is built once, then shared by everyone who can open it.
async function buildAllProjectWeeks(week: WeeklyEmailWeek) {
  const weeks = new Map<string, ProjectWeek | null>();
  for (const project of await monitoredProjects()) {
    if (!project.domain) continue;
    try {
      weeks.set(
        project.id,
        await buildProjectWeek(
          { id: project.id, name: project.name, domain: project.domain },
          week,
        ),
      );
    } catch (error) {
      if (
        !(error instanceof GscNotConnectedError) &&
        !isExpectedGrantFailure(error)
      )
        console.error(`[acsd-weekly] ${project.domain}:`, error);
      weeks.set(project.id, null);
    }
  }
  return weeks;
}

async function projectsFor(
  userId: string,
  weeks: Map<string, ProjectWeek | null>,
) {
  const memberships = await AuthRepository.listMembershipsForUser(userId);
  const projects: ProjectWeek[] = [];
  for (const [projectId, projectWeek] of weeks) {
    if (!projectWeek) continue;
    for (const membership of memberships) {
      const access = await getAccessibleProject(
        {
          userId,
          organizationId: membership.organizationId,
          role: membership.role,
        },
        projectId,
      );
      if (access) {
        projects.push(projectWeek);
        break;
      }
    }
  }
  return sortBy(projects, [(project) => project.clicks, "desc"]);
}

async function queueEmail(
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

// The Monday 06:00 UTC of this week, so a preview on any day shows the last
// e-mail's data.
function lastMondayMorning(now: Date) {
  const daysSinceMonday = (now.getUTCDay() + 6) % 7;
  return new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() - daysSinceMonday,
      SEND_HOUR_UTC,
    ),
  );
}
