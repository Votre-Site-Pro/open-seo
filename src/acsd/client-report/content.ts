// ACSD - one project's month for the client report: Search Console totals vs
// the month before, clicks per day, top pages and queries, leads and the
// latest health score.
import { sortBy } from "remeda";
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
};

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

  const [leads, leadsPrev, healthScore] = await Promise.all([
    countLeads(project.id, month.range),
    countLeads(project.id, month.previousRange),
    latestHealthScore(project.id),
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
  };
}
