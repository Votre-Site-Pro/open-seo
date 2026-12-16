// ACSD - Google Analytics part of the client report: all visitors (not only
// Google search), where they come from, countries, devices, entry pages.
// Null when the project has no Analytics property connected.
import { Ga4ConnectionRepository } from "@/server/features/ga4/repositories/Ga4ConnectionRepository";
import {
  createGa4DataClient,
  type Ga4RunReportRequest,
  type Ga4RunReportResponse,
} from "@/server/lib/ga4Client";
import type { ReportMonth } from "./period";

type Range = { startDate: string; endDate: string };

export type Totals = {
  users: number;
  newUsers: number;
  sessions: number;
  views: number;
  conversions: number;
  /** Seconds per session. */
  duration: number;
};

export type Slice = { key: string; sessions: number; prevSessions: number };

export type Analytics = {
  now: Totals;
  before: Totals;
  channels: Slice[];
  countries: Slice[];
  devices: Slice[];
  landingPages: (Slice & { conversions: number })[];
};

const TOTAL_METRICS = [
  "totalUsers",
  "newUsers",
  "sessions",
  "screenPageViews",
  "keyEvents",
  "averageSessionDuration",
];

function request(
  range: Range,
  dimension: string | null,
  metrics: string[],
  limit: number,
): Ga4RunReportRequest {
  return {
    dateRanges: [range],
    dimensions: dimension ? [{ name: dimension }] : [],
    metrics: metrics.map((name) => ({ name })),
    offset: "0",
    limit: String(limit),
    orderBys: [{ metric: { metricName: metrics[0] }, desc: true }],
    keepEmptyRows: false,
    returnPropertyQuota: true,
  };
}

const value = (row: { metricValues?: { value: string }[] }, index: number) =>
  Number(row.metricValues?.[index]?.value ?? 0) || 0;

function totals(response: Ga4RunReportResponse): Totals {
  const row = response.rows?.[0] ?? {};
  return {
    users: value(row, 0),
    newUsers: value(row, 1),
    sessions: value(row, 2),
    views: value(row, 3),
    conversions: value(row, 4),
    duration: value(row, 5),
  };
}

const key = (row: { dimensionValues?: { value: string }[] }) =>
  row.dimensionValues?.[0]?.value ?? "";

function slices(
  now: Ga4RunReportResponse,
  before: Ga4RunReportResponse | null,
  top: number,
): Slice[] {
  const previous = new Map(
    (before?.rows ?? []).map((row) => [key(row), value(row, 0)]),
  );
  return (now.rows ?? [])
    .filter((row) => key(row) && key(row) !== "(not set)")
    .slice(0, top)
    .map((row) => ({
      key: key(row),
      sessions: value(row, 0),
      prevSessions: previous.get(key(row)) ?? 0,
    }));
}

export async function buildAnalytics(
  projectId: string,
  month: ReportMonth,
): Promise<Analytics | null> {
  const connection = await Ga4ConnectionRepository.getByProjectId(projectId);
  if (!connection) return null;
  const client = createGa4DataClient({
    userId: connection.connectedByUserId,
    ga4AccountId: connection.ga4AccountId,
    propertyId: connection.propertyId,
  });
  const run = (
    range: Range,
    dimension: string | null,
    metrics: string[],
    limit = 25,
  ) => client.runReport(request(range, dimension, metrics, limit));

  const [
    now,
    before,
    channels,
    channelsBefore,
    countries,
    devices,
    pages,
    pagesBefore,
  ] = await Promise.all([
    run(month.range, null, TOTAL_METRICS, 1),
    run(month.previousRange, null, TOTAL_METRICS, 1),
    run(month.range, "sessionDefaultChannelGroup", ["sessions"]),
    run(month.previousRange, "sessionDefaultChannelGroup", ["sessions"]),
    run(month.range, "countryId", ["sessions"]),
    run(month.range, "deviceCategory", ["sessions"]),
    run(month.range, "landingPage", ["sessions", "keyEvents"], 50),
    run(month.previousRange, "landingPage", ["sessions"], 200),
  ]);
  const current = totals(now);
  if (current.sessions === 0) return null;

  const conversionsByPage = new Map(
    (pages.rows ?? []).map((row) => [
      row.dimensionValues?.[0]?.value ?? "",
      value(row, 1),
    ]),
  );
  return {
    now: current,
    before: totals(before),
    channels: slices(channels, channelsBefore, 6),
    countries: slices(countries, null, 5),
    devices: slices(devices, null, 3),
    landingPages: slices(pages, pagesBefore, 6).map((slice) => ({
      ...slice,
      conversions: conversionsByPage.get(slice.key) ?? 0,
    })),
  };
}
