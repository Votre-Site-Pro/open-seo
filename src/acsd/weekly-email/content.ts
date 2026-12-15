// ACSD - one project's week for the Votre Site Pro weekly e-mail (French):
// Search Console totals vs the week before, the queries that moved most,
// leads received and the latest health score.
import { and, count, eq, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import { acsdLead } from "@/db/acsd.schema";
import { getAuditHealth } from "@/acsd/health-score/service";
import { AuditRepository } from "@/server/features/audit/repositories/AuditRepository";
import { GscService } from "@/server/features/gsc/services/GscService";
import {
  buildClickChanges,
  sumSearchTotals,
} from "@/server/features/gsc/searchPerformanceReport";
import { AuditStatus } from "@/shared/audit-status";

import type { WeeklyEmailWeek } from "./week";

type Range = { startDate: string; endDate: string };

const ROW_LIMIT = 1000;
// A query must gain or lose at least this many clicks to be listed.
const MIN_CLICK_CHANGE = 3;
const MOVERS_PER_SIDE = 3;

export type ProjectWeek = {
  projectId: string;
  name: string;
  domain: string;
  clicks: number;
  clicksPrev: number;
  impressions: number;
  impressionsPrev: number;
  ctr: number;
  ctrPrev: number;
  position: number;
  positionPrev: number;
  movers: { query: string; change: number }[];
  leads: number;
  healthScore: number | null;
};

/** Null when Search Console has no impressions for the week. Throws what
 *  GscService throws (not connected, lost Google grant). */
export async function buildProjectWeek(
  project: { id: string; name: string; domain: string },
  week: WeeklyEmailWeek,
): Promise<ProjectWeek | null> {
  const gsc = await GscService.getWeeklyPerformance({
    projectId: project.id,
    range: week.range,
    previousRange: week.previousRange,
    comparisonRowLimit: ROW_LIMIT,
  });
  if (!gsc) return null;
  const now = sumSearchTotals(gsc.days);
  if (now.impressions === 0) return null;
  const before = sumSearchTotals(gsc.previousDays);

  const { gained, lost } = buildClickChanges(
    gsc.queries,
    gsc.previousQueries,
    ROW_LIMIT,
  );
  const biggest = (rows: typeof gained) =>
    rows
      .filter(
        (row) => Math.abs(row.clicks - row.prevClicks) >= MIN_CLICK_CHANGE,
      )
      .slice(0, MOVERS_PER_SIDE)
      .map((row) => ({ query: row.key, change: row.clicks - row.prevClicks }));

  const [leads, healthScore] = await Promise.all([
    countLeads(project.id, week.range),
    latestHealthScore(project.id),
  ]);

  return {
    projectId: project.id,
    name: project.name,
    domain: project.domain,
    clicks: now.clicks,
    clicksPrev: before.clicks,
    impressions: now.impressions,
    impressionsPrev: before.impressions,
    ctr: now.ctr,
    ctrPrev: before.ctr,
    position: now.position,
    positionPrev: before.position,
    movers: [...biggest(gained), ...biggest(lost)],
    leads,
    healthScore,
  };
}

export async function countLeads(projectId: string, range: Range) {
  const [row] = await db
    .select({ total: count() })
    .from(acsdLead)
    .where(
      and(
        eq(acsdLead.projectId, projectId),
        gte(acsdLead.createdAt, range.startDate),
        lte(acsdLead.createdAt, `${range.endDate}T23:59:59.999Z`),
      ),
    );
  return row?.total ?? 0;
}

export async function latestHealthScore(projectId: string) {
  const audits = await AuditRepository.getAuditsByProject(projectId);
  const audit = audits.find((row) => row.status === AuditStatus.Completed);
  if (!audit) return null;
  return (await getAuditHealth(audit.id, projectId)).score;
}
