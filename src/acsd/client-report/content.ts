// ACSD - one project's month for the client report: Search Console totals vs
// the month before, clicks per day, top pages and queries, leads and the
// latest health score.
import { and, desc, eq, inArray, lte } from "drizzle-orm";
import { sortBy } from "remeda";
import { db } from "@/db";
import { rankCheckRuns, rankSnapshots, rankTrackingConfigs } from "@/db/schema";
import { countLeads, latestHealthScore } from "@/acsd/weekly-email/content";
import { GscService } from "@/server/features/gsc/services/GscService";
import { sumSearchTotals } from "@/server/features/gsc/searchPerformanceReport";
import type { GscSearchAnalyticsRow } from "@/server/lib/gscClient";
import type { ReportMonth } from "./month";

const ROW_LIMIT = 1000;
const TOP = 5;

export type TopRow = { key: string; clicks: number; prevClicks: number };

export type ProjectMonth = {
  domain: string;
  clicks: number;
  clicksPrev: number;
  impressions: number;
  impressionsPrev: number;
  position: number;
  positionPrev: number;
  days: { date: string; clicks: number }[];
  pages: TopRow[];
  queries: TopRow[];
  leads: number;
  leadsPrev: number;
  healthScore: number | null;
  rankings: Rankings | null;
};

export type RankRow = {
  keyword: string;
  position: number | null;
  prev: number | null;
};

export type Rankings = {
  tracked: number;
  top3: number;
  top10: number;
  up: number;
  down: number;
  rows: RankRow[];
};

const RANK_ROWS = 10;
// Not found sorts after every real position.
const rank = (row: RankRow) => row.position ?? 1000;

async function lastRunBefore(configId: string, endDate: string) {
  const [run] = await db
    .select({ id: rankCheckRuns.id })
    .from(rankCheckRuns)
    .where(
      and(
        eq(rankCheckRuns.configId, configId),
        eq(rankCheckRuns.status, "completed"),
        eq(rankCheckRuns.isSubsetRun, false),
        lte(rankCheckRuns.startedAt, `${endDate}T23:59:59.999Z`),
      ),
    )
    .orderBy(desc(rankCheckRuns.startedAt))
    .limit(1);
  return run?.id ?? null;
}

/** Tracked keywords at the end of the month vs the end of the month before
 *  (desktop where both devices are tracked). Null without rank tracking. */
async function buildRankings(
  projectId: string,
  month: ReportMonth,
): Promise<Rankings | null> {
  const configs = await db
    .select({ id: rankTrackingConfigs.id })
    .from(rankTrackingConfigs)
    .where(
      and(
        eq(rankTrackingConfigs.projectId, projectId),
        eq(rankTrackingConfigs.isActive, true),
      ),
    );
  const rows = new Map<string, RankRow>();
  for (const config of configs) {
    const now = await lastRunBefore(config.id, month.range.endDate);
    if (!now) continue;
    const before = await lastRunBefore(config.id, month.previousRange.endDate);
    const snapshots = await db
      .select({
        runId: rankSnapshots.runId,
        keyword: rankSnapshots.keyword,
        device: rankSnapshots.device,
        position: rankSnapshots.position,
      })
      .from(rankSnapshots)
      .where(inArray(rankSnapshots.runId, before ? [now, before] : [now]));
    const pick = (runId: string) => {
      const byKeyword = new Map<string, number | null>();
      for (const row of snapshots) {
        if (row.runId !== runId) continue;
        if (row.device === "desktop" || !byKeyword.has(row.keyword))
          byKeyword.set(row.keyword, row.position);
      }
      return byKeyword;
    };
    const current = pick(now);
    const previous = before ? pick(before) : new Map<string, number | null>();
    for (const [keyword, position] of current) {
      if (!rows.has(keyword))
        rows.set(keyword, {
          keyword,
          position,
          prev: previous.get(keyword) ?? null,
        });
    }
  }
  if (rows.size === 0) return null;
  const all = [...rows.values()];
  return {
    tracked: all.length,
    top3: all.filter((row) => row.position !== null && row.position <= 3)
      .length,
    top10: all.filter((row) => row.position !== null && row.position <= 10)
      .length,
    up: all.filter((row) => row.prev !== null && rank(row) < row.prev).length,
    down: all.filter((row) => row.prev !== null && rank(row) > row.prev).length,
    rows: sortBy(all, [rank, "asc"]).slice(0, RANK_ROWS),
  };
}

function top(
  rows: GscSearchAnalyticsRow[],
  previous: GscSearchAnalyticsRow[],
): TopRow[] {
  const before = new Map(previous.map((row) => [row.keys?.[0], row.clicks]));
  return sortBy(rows, [(row) => row.clicks, "desc"])
    .filter((row) => row.clicks > 0 && row.keys?.[0])
    .slice(0, TOP)
    .map((row) => {
      const key = row.keys?.[0] ?? "";
      return { key, clicks: row.clicks, prevClicks: before.get(key) ?? 0 };
    });
}

/** Null when Search Console has no impressions for the month. Throws what
 *  GscService throws (not connected, lost Google grant). */
export async function buildProjectMonth(
  project: { id: string; domain: string },
  month: ReportMonth,
): Promise<ProjectMonth | null> {
  const gsc = await GscService.getWeeklyPerformance({
    projectId: project.id,
    range: month.range,
    previousRange: month.previousRange,
    comparisonRowLimit: ROW_LIMIT,
  });
  if (!gsc) return null;
  const now = sumSearchTotals(gsc.days);
  if (now.impressions === 0) return null;
  const before = sumSearchTotals(gsc.previousDays);

  const clicksByDay = new Map(gsc.days.map((row) => [row.keys?.[0], row]));
  const days: ProjectMonth["days"] = [];
  for (
    let day = Date.parse(month.range.startDate);
    day <= Date.parse(month.range.endDate);
    day += 86_400_000
  ) {
    const date = new Date(day).toISOString().slice(0, 10);
    days.push({ date, clicks: clicksByDay.get(date)?.clicks ?? 0 });
  }

  const [leads, leadsPrev, healthScore, rankings] = await Promise.all([
    countLeads(project.id, month.range),
    countLeads(project.id, month.previousRange),
    latestHealthScore(project.id),
    buildRankings(project.id, month),
  ]);

  return {
    domain: project.domain,
    clicks: now.clicks,
    clicksPrev: before.clicks,
    impressions: now.impressions,
    impressionsPrev: before.impressions,
    position: now.position,
    positionPrev: before.position,
    days,
    pages: top(gsc.pages, gsc.previousPages),
    queries: top(gsc.queries, gsc.previousQueries),
    leads,
    leadsPrev,
    healthScore,
    rankings,
  };
}
