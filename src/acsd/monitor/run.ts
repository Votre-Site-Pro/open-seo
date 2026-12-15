// ACSD - site alerts, run from the standalone cron (wrangler.standalone.json):
// "*/5 * * * *" checks uptime, "17 3 * * *" runs the nightly checks.
import { env } from "cloudflare:workers";
import { getAuthMode } from "@/lib/auth-mode";
import { checkAudits, checkRankDrops, checkSearchConsole } from "./nightly";
import { monitoredProjects, type MonitoredProject } from "./store";
import { checkUptime } from "./uptime";

const EVERY_5_MIN = "*/5 * * * *";
const NIGHTLY = "17 3 * * *";

export async function runAcsdMonitor(cron: string) {
  if (getAuthMode(env.AUTH_MODE) !== "password") return;
  if (cron !== EVERY_5_MIN && cron !== NIGHTLY) return;
  const projects = (await monitoredProjects()).filter(
    (project): project is MonitoredProject => Boolean(project.domain),
  );

  if (cron === EVERY_5_MIN) {
    await checkUptime(projects);
    // Monthly client report (src/acsd/client-report). The weekly team e-mail
    // is off: Pedro wants reports to go to each client, not a summary to him.
    try {
      const { runClientReports } = await import("@/acsd/client-report/run");
      await runClientReports(new Date());
    } catch (error) {
      console.error("[acsd-client-report] failed:", error);
    }
    return;
  }
  for (const project of projects)
    for (const check of [checkRankDrops, checkSearchConsole, checkAudits]) {
      try {
        await check(project);
      } catch (error) {
        // One project's Google grant or data problem shouldn't stop the rest.
        console.error(`[acsd-monitor] ${check.name} ${project.domain}:`, error);
      }
    }
}
