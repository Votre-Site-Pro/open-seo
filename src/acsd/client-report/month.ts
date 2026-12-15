// ACSD - which month the client report covers and when it goes out.

export type ReportMonth = {
  /** YYYY-MM of the month reported on. */
  month: string;
  range: { startDate: string; endDate: string };
  previousRange: { startDate: string; endDate: string };
};

const HOUR_MS = 60 * 60 * 1000;
// Search Console needs about two days to finish a day, so the report on the
// previous month goes out on the 3rd, 07:00 in Brussels (06:00 UTC in winter).
export const SEND_DAY = 3;
export const SEND_HOUR_UTC = 6;
const SEND_WINDOW_MS = 12 * HOUR_MS;

const isoDay = (date: Date) => date.toISOString().slice(0, 10);

/** The calendar month before the one `now` is in. */
export function previousMonth(now: Date): ReportMonth {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const start = new Date(Date.UTC(year, month - 1, 1));
  const end = new Date(Date.UTC(year, month, 0));
  const prevStart = new Date(Date.UTC(year, month - 2, 1));
  const prevEnd = new Date(Date.UTC(year, month - 1, 0));
  return {
    month: isoDay(start).slice(0, 7),
    range: { startDate: isoDay(start), endDate: isoDay(end) },
    previousRange: { startDate: isoDay(prevStart), endDate: isoDay(prevEnd) },
  };
}

/** The month to send, or null outside the send window. */
export function reportMonthToSend(now: Date): ReportMonth | null {
  const sendAt = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    SEND_DAY,
    SEND_HOUR_UTC,
  );
  const elapsed = now.getTime() - sendAt;
  if (elapsed < 0 || elapsed >= SEND_WINDOW_MS) return null;
  return previousMonth(now);
}
