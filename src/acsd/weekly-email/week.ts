// ACSD - when the weekly e-mail goes out and which days it covers.
import { resolveDateRange } from "@/server/features/gsc/searchAnalytics";
import { previousPeriod } from "@/server/features/gsc/searchPerformanceReport";

export type WeeklyEmailWeek = {
  weekStart: string;
  range: { startDate: string; endDate: string };
  previousRange: { startDate: string; endDate: string };
};

const HOUR_MS = 60 * 60 * 1000;
// Monday 06:00 UTC = 07:00 in Brussels in winter, 08:00 in summer.
export const SEND_HOUR_UTC = 6;
const SEND_WINDOW_MS = 12 * HOUR_MS;

/** The week to send, or null outside Monday's send window. Data ends three
 *  days before Monday, as in the app, because Search Console lags. */
export function weeklyEmailWeek(now: Date): WeeklyEmailWeek | null {
  const daysSinceMonday = (now.getUTCDay() + 6) % 7;
  const monday = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() - daysSinceMonday,
    ),
  );
  const elapsed = now.getTime() - monday.getTime() - SEND_HOUR_UTC * HOUR_MS;
  if (elapsed < 0 || elapsed >= SEND_WINDOW_MS) return null;
  const range = resolveDateRange({ dateRange: "last_7_days" }, monday);
  return {
    weekStart: monday.toISOString().slice(0, 10),
    range,
    previousRange: previousPeriod(range.startDate, range.endDate),
  };
}
