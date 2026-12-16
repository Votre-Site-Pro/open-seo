// ACSD - keyword positions for the client report: where every tracked keyword
// stands at the end of the month vs the month before, the 6-month trend of
// average position and share in the top 3 / top 10, and the domains that
// compete on the same keywords (DataForSEO, once per project and month).
import { and, asc, eq, gte, inArray, lte } from "drizzle-orm";
import { sortBy } from "remeda";
import { db } from "@/db";
import {
  member,
  projects,
  rankCheckRuns,
  rankSnapshots,
  rankTrackingConfigs,
  rankTrackingKeywords,
  user,
} from "@/db/schema";
import { readState, writeState } from "@/acsd/monitor/store";
import { createDataforseoClient } from "@/server/lib/dataforseo/client";
import type { ReportMonth } from "./period";

export type RankRow = {
  keyword: string;
  position: number | null;
  prev: number | null;
  url: string | null;
  volume: number | null;
};

export type TrendPoint = {
  date: string;
  average: number | null;
  top3: number;
  top10: number;
};

export type Competitor = {
  domain: string;
  visibility: number;
  averagePosition: number;
  keywords: number;
  isClient: boolean;
};

export type Rankings = {
  domain: string;
  tracked: number;
  top3: number;
  top10: number;
  up: number;
  down: number;
  average: number | null;
  rows: RankRow[];
  trend: TrendPoint[];
  competitors: Competitor[];
};

const TREND_DAYS = 183;
const MAX_POINTS = 26;
const MAX_ROWS = 30;
// Not found sorts after every real position.
const rank = (row: { position: number | null }) => row.position ?? 1000;

type Run = { id: string; startedAt: string };

/** One position per keyword: desktop where both devices are tracked. */
function positions(
  snapshots: {
    runId: string;
    keywordId: string;
    device: string;
    position: number | null;
    url: string | null;
  }[],
  runId: string,
) {
  const byKeyword = new Map<
    string,
    { position: number | null; url: string | null }
  >();
  for (const row of snapshots) {
    if (row.runId !== runId) continue;
    if (row.device === "desktop" || !byKeyword.has(row.keywordId))
      byKeyword.set(row.keywordId, { position: row.position, url: row.url });
  }
  return byKeyword;
}

function lastBefore(runs: Run[], endDate: string) {
  const end = `${endDate}T23:59:59.999Z`;
  let found: Run | null = null;
  for (const run of runs) if (run.startedAt <= end) found = run;
  return found;
}

export async function buildRankings(
  projectId: string,
  month: ReportMonth,
  options: { competitors: boolean },
): Promise<Rankings | null> {
  // The project's national tracker (the first one), like the Rank Tracking page.
  const [config] = await db
    .select({
      id: rankTrackingConfigs.id,
      domain: rankTrackingConfigs.domain,
      locationCode: rankTrackingConfigs.locationCode,
      languageCode: rankTrackingConfigs.languageCode,
    })
    .from(rankTrackingConfigs)
    .where(
      and(
        eq(rankTrackingConfigs.projectId, projectId),
        eq(rankTrackingConfigs.isActive, true),
      ),
    )
    .orderBy(asc(rankTrackingConfigs.createdAt))
    .limit(1);
  if (!config) return null;

  const since = new Date(
    Date.parse(month.range.endDate) - TREND_DAYS * 86_400_000,
  ).toISOString();
  const runs = await db
    .select({ id: rankCheckRuns.id, startedAt: rankCheckRuns.startedAt })
    .from(rankCheckRuns)
    .where(
      and(
        eq(rankCheckRuns.configId, config.id),
        eq(rankCheckRuns.status, "completed"),
        eq(rankCheckRuns.isSubsetRun, false),
        gte(rankCheckRuns.startedAt, since),
        lte(rankCheckRuns.startedAt, `${month.range.endDate}T23:59:59.999Z`),
      ),
    )
    .orderBy(asc(rankCheckRuns.startedAt));
  const now = lastBefore(runs, month.range.endDate);
  if (!now) return null;
  const before = lastBefore(runs, month.previousRange.endDate);

  // Evenly spaced runs for the trend, always ending on the latest one.
  const every = Math.max(1, Math.ceil(runs.length / MAX_POINTS));
  const trendRuns = runs.filter(
    (_, index) => (runs.length - 1 - index) % every === 0,
  );
  const runIds = [
    ...new Set([...trendRuns.map((run) => run.id), now.id, before?.id]),
  ].filter((id): id is string => Boolean(id));

  const snapshots = await db
    .select({
      runId: rankSnapshots.runId,
      keywordId: rankSnapshots.trackingKeywordId,
      device: rankSnapshots.device,
      position: rankSnapshots.position,
      url: rankSnapshots.url,
    })
    .from(rankSnapshots)
    .where(inArray(rankSnapshots.runId, runIds));
  const keywords = await db
    .select({
      id: rankTrackingKeywords.id,
      keyword: rankTrackingKeywords.keyword,
      volume: rankTrackingKeywords.searchVolume,
    })
    .from(rankTrackingKeywords)
    .where(eq(rankTrackingKeywords.configId, config.id));
  const keywordById = new Map(keywords.map((row) => [row.id, row]));

  const current = positions(snapshots, now.id);
  const previous = before
    ? positions(snapshots, before.id)
    : new Map<string, { position: number | null; url: string | null }>();
  const all: RankRow[] = [];
  for (const [keywordId, value] of current) {
    const keyword = keywordById.get(keywordId);
    if (!keyword) continue;
    all.push({
      keyword: keyword.keyword,
      position: value.position,
      prev: previous.get(keywordId)?.position ?? null,
      url: value.url,
      volume: keyword.volume,
    });
  }
  if (all.length === 0) return null;

  const trend = trendRuns.map((run) => {
    const values = [...positions(snapshots, run.id).values()];
    const found = values.filter((value) => value.position !== null);
    const share = (limit: number) =>
      values.length
        ? Math.round(
            (found.filter((value) => (value.position ?? 0) <= limit).length /
              values.length) *
              100,
          )
        : 0;
    return {
      date: run.startedAt.slice(0, 10),
      average: found.length
        ? Math.round(
            (found.reduce((sum, value) => sum + (value.position ?? 0), 0) /
              found.length) *
              10,
          ) / 10
        : null,
      top3: share(3),
      top10: share(10),
    };
  });

  const found = all.filter((row) => row.position !== null);
  return {
    domain: config.domain,
    tracked: all.length,
    top3: found.filter((row) => rank(row) <= 3).length,
    top10: found.filter((row) => rank(row) <= 10).length,
    up: all.filter((row) => row.prev !== null && rank(row) < row.prev).length,
    down: all.filter((row) => row.prev !== null && rank(row) > row.prev).length,
    average: trend.at(-1)?.average ?? null,
    rows: sortBy(all, [rank, "asc"]).slice(0, MAX_ROWS),
    trend,
    competitors: options.competitors
      ? await competitorsFor(projectId, month, config, all).catch(
          (error: unknown) => {
            console.error(
              `[acsd-client-report] competitors ${projectId}:`,
              error,
            );
            return [];
          },
        )
      : [],
  };
}

/** Domains ranking on the same keywords, kept per project and month so a
 *  preview never pays twice. */
async function competitorsFor(
  projectId: string,
  month: ReportMonth,
  config: { domain: string; locationCode: number; languageCode: string },
  rows: RankRow[],
): Promise<Competitor[]> {
  const key = `client-report-competitors:${month.month}:${projectId}`;
  const saved = await readState<Competitor[]>(key);
  if (saved) return saved;

  const billing = await billingFor(projectId);
  if (!billing) return [];
  const client = createDataforseoClient(billing);
  const result = await client.labs.serpCompetitors({
    keywords: sortBy(rows, [(row) => row.volume ?? 0, "desc"])
      .slice(0, 20)
      .map((row) => row.keyword),
    locationCode: config.locationCode,
    languageCode: config.languageCode,
    limit: 12,
  });
  const clientDomain = config.domain.replace(/^www\./, "");
  const competitors = result
    .filter((item) => item.domain)
    .map((item) => {
      const domain = String(item.domain).replace(/^www\./, "");
      return {
        domain,
        visibility: Math.round((item.visibility ?? 0) * 100),
        averagePosition: Math.round((item.avg_position ?? 0) * 10) / 10,
        keywords: item.keywords_count ?? 0,
        isClient: domain === clientDomain,
      };
    })
    .slice(0, 10);
  await writeState(key, competitors);
  return competitors;
}

// The organization owner pays for the call, as when they run research.
async function billingFor(projectId: string) {
  const [row] = await db
    .select({
      organizationId: projects.organizationId,
      userId: user.id,
      userEmail: user.email,
    })
    .from(projects)
    .innerJoin(member, eq(member.organizationId, projects.organizationId))
    .innerJoin(user, eq(user.id, member.userId))
    .where(and(eq(projects.id, projectId), eq(member.role, "owner")))
    .limit(1);
  return row ? { ...row, projectId } : null;
}
