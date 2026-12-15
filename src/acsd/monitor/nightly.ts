// ACSD - nightly checks: ranking drops after each new rank check, a fall in
// Search Console clicks, and new critical errors after each new site audit.
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  auditIssues,
  audits,
  rankCheckRuns,
  rankSnapshots,
  rankTrackingConfigs,
} from "@/db/schema";
import { AuditStatus } from "@/shared/audit-status";
import { GscConnectionRepository } from "@/server/features/gsc/repositories/GscConnectionRepository";
import { GscService } from "@/server/features/gsc/services/GscService";
import {
  addAlert,
  readState,
  writeState,
  type MonitoredProject,
} from "./store";

// A keyword counts as dropped when it was in the top 20 and fell 5+ places
// or out of the results.
const RANK_WATCH_TOP = 20;
const RANK_DROP_PLACES = 5;
// Clicks: last 7 days vs the 7 before, alert at -30% when there was real traffic.
const GSC_DROP_RATIO = 0.3;
const GSC_MIN_CLICKS = 20;
const GSC_ALERT_EVERY_DAYS = 7;
const MAX_LINES = 30;

function lines(items: string[]) {
  const shown = items.slice(0, MAX_LINES);
  if (items.length > MAX_LINES)
    shown.push(`… and ${items.length - MAX_LINES} more`);
  return shown.join("\n");
}

export async function checkRankDrops(project: MonitoredProject) {
  const configs = await db
    .select({ id: rankTrackingConfigs.id, domain: rankTrackingConfigs.domain })
    .from(rankTrackingConfigs)
    .where(
      and(
        eq(rankTrackingConfigs.projectId, project.id),
        eq(rankTrackingConfigs.isActive, true),
      ),
    );
  for (const config of configs) {
    const runs = await db
      .select({ id: rankCheckRuns.id })
      .from(rankCheckRuns)
      .where(
        and(
          eq(rankCheckRuns.configId, config.id),
          eq(rankCheckRuns.status, "completed"),
          eq(rankCheckRuns.isSubsetRun, false),
        ),
      )
      .orderBy(desc(rankCheckRuns.startedAt))
      .limit(2);
    const key = `rank:${config.id}`;
    if (runs.length < 2 || (await readState<string>(key)) === runs[0].id)
      continue;

    const snapshots = await db
      .select({
        runId: rankSnapshots.runId,
        keywordId: rankSnapshots.trackingKeywordId,
        keyword: rankSnapshots.keyword,
        device: rankSnapshots.device,
        position: rankSnapshots.position,
      })
      .from(rankSnapshots)
      .where(inArray(rankSnapshots.runId, [runs[0].id, runs[1].id]));
    const before = new Map(
      snapshots
        .filter((row) => row.runId === runs[1].id)
        .map((row) => [`${row.keywordId}:${row.device}`, row.position]),
    );
    const drops: string[] = [];
    for (const row of snapshots) {
      if (row.runId !== runs[0].id) continue;
      const was = before.get(`${row.keywordId}:${row.device}`);
      if (was == null || was > RANK_WATCH_TOP) continue;
      if (row.position == null || row.position - was >= RANK_DROP_PLACES)
        drops.push(
          `${row.keyword} (${row.device}): ${was} → ${row.position ?? "not found"}`,
        );
    }
    if (drops.length)
      await addAlert({
        projectId: project.id,
        kind: "rank",
        title: `Positions en baisse : ${config.domain} (${drops.length} mot${drops.length > 1 ? "s" : ""}-clé${drops.length > 1 ? "s" : ""})`,
        body: `Latest rank check vs the one before:\n${lines(drops)}`,
      });
    await writeState(key, runs[0].id);
  }
}

function isoDay(date: Date) {
  return date.toISOString().slice(0, 10);
}

export async function checkSearchConsole(project: MonitoredProject) {
  if (!(await GscConnectionRepository.getByProjectId(project.id))) return;
  const key = `gsc:${project.id}`;
  const last = await readState<string>(key);
  if (last && Date.now() - Date.parse(last) < GSC_ALERT_EVERY_DAYS * 864e5)
    return;

  // Search Console data lags ~3 days.
  const end = new Date(Date.now() - 3 * 864e5);
  const start = new Date(end.getTime() - 13 * 864e5);
  const split = isoDay(new Date(end.getTime() - 6 * 864e5));
  const result = await GscService.getPerformance({
    projectId: project.id,
    dimensions: ["date"],
    startDate: isoDay(start),
    endDate: isoDay(end),
    rowLimit: 100,
  });
  let recent = 0;
  let previous = 0;
  for (const row of result.rows) {
    const day = row.keys?.[0] ?? "";
    if (day >= split) recent += row.clicks ?? 0;
    else previous += row.clicks ?? 0;
  }
  if (previous < GSC_MIN_CLICKS) return;
  const fall = (previous - recent) / previous;
  if (fall < GSC_DROP_RATIO) return;
  await addAlert({
    projectId: project.id,
    kind: "gsc",
    title: `Clics Google en baisse de ${Math.round(fall * 100)} % : ${project.domain}`,
    body: `Clics Google sur les 7 derniers jours : ${recent} (les 7 jours d'avant : ${previous}).\nPériode du ${isoDay(start)} au ${isoDay(end)}, propriété Search Console ${result.siteUrl}.`,
  });
  await writeState(key, new Date().toISOString());
}

async function criticalCounts(auditId: string) {
  const rows = await db
    .select({ type: auditIssues.issueType })
    .from(auditIssues)
    .where(
      and(
        eq(auditIssues.auditId, auditId),
        eq(auditIssues.severity, "critical"),
      ),
    );
  const counts = new Map<string, number>();
  for (const row of rows) counts.set(row.type, (counts.get(row.type) ?? 0) + 1);
  return counts;
}

export async function checkAudits(project: MonitoredProject) {
  const latest = await db
    .select({ id: audits.id })
    .from(audits)
    .where(
      and(
        eq(audits.projectId, project.id),
        eq(audits.status, AuditStatus.Completed),
      ),
    )
    .orderBy(desc(audits.startedAt))
    .limit(2);
  const key = `audit:${project.id}`;
  if (!latest.length || (await readState<string>(key)) === latest[0].id) return;
  await writeState(key, latest[0].id);
  if (latest.length < 2) return;

  const now = await criticalCounts(latest[0].id);
  const before = await criticalCounts(latest[1].id);
  const worse: string[] = [];
  for (const [type, count] of now) {
    const was = before.get(type) ?? 0;
    if (count > was)
      worse.push(`${type.replaceAll("-", " ")}: ${was} → ${count}`);
  }
  if (!worse.length) return;
  await addAlert({
    projectId: project.id,
    kind: "audit",
    title: `Nouvelles erreurs d'audit : ${project.domain}`,
    body: `Problèmes critiques en hausse depuis l'audit précédent :\n${lines(worse)}\nOuvrez l'audit du site dans l'outil SEO pour voir les pages et comment les corriger.`,
  });
}
