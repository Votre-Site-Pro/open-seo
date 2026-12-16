// ACSD - the period a client report covers (a calendar month or a week) and
// when a scheduled report is due.

export type Frequency = "monthly" | "weekly";

export type ReportMonth = {
  kind: Frequency;
  /** "2026-11" for a month, "w2026-12-07" (first day) for a week. */
  month: string;
  range: { startDate: string; endDate: string };
  previousRange: { startDate: string; endDate: string };
};

const DAY_MS = 86_400_000;
// Search Console needs about two days to finish a day: a weekly report covers
// the 7 days that end 3 days before it is sent.
const LAG_DAYS = 3;
export const SEND_HOUR_UTC = 6;

const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10);

/** The calendar month before the one `now` is in. */
export function previousMonth(now: Date): ReportMonth {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const start = Date.UTC(year, month - 1, 1);
  return {
    kind: "monthly",
    month: isoDay(start).slice(0, 7),
    range: {
      startDate: isoDay(start),
      endDate: isoDay(Date.UTC(year, month, 0)),
    },
    previousRange: {
      startDate: isoDay(Date.UTC(year, month - 2, 1)),
      endDate: isoDay(Date.UTC(year, month - 1, 0)),
    },
  };
}

function weekStarting(start: number): ReportMonth {
  return {
    kind: "weekly",
    month: `w${isoDay(start)}`,
    range: { startDate: isoDay(start), endDate: isoDay(start + 6 * DAY_MS) },
    previousRange: {
      startDate: isoDay(start - 7 * DAY_MS),
      endDate: isoDay(start - DAY_MS),
    },
  };
}

/** The 7 complete days a weekly report sent on `now` covers. */
export function previousWeek(now: Date): ReportMonth {
  const today = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  return weekStarting(today - (LAG_DAYS + 6) * DAY_MS);
}

export function lastPeriod(kind: Frequency, now = new Date()) {
  return kind === "weekly" ? previousWeek(now) : previousMonth(now);
}

/** Back from the key used in links and history. */
export function periodFromKey(key: string): ReportMonth | null {
  const week = /^w(\d{4}-\d{2}-\d{2})$/.exec(key);
  if (week) {
    const start = Date.parse(`${week[1]}T00:00:00Z`);
    return Number.isNaN(start) ? null : weekStarting(start);
  }
  const month = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(key);
  if (!month) return null;
  // previousMonth() of the following month gives this month.
  return previousMonth(
    new Date(Date.UTC(Number(month[1]), Number(month[2]), 15)),
  );
}

/** The period to send now, or null when the report isn't due today.
 *  `day` is 1 (Monday) to 7 for weekly, 1 to 31 for monthly; the 31st means
 *  the last day in shorter months. */
export function duePeriod(
  schedule: { frequency: Frequency; day: number },
  now: Date,
): ReportMonth | null {
  if (now.getUTCHours() < SEND_HOUR_UTC) return null;
  if (schedule.frequency === "weekly") {
    const weekday = now.getUTCDay() || 7;
    return weekday === schedule.day ? previousWeek(now) : null;
  }
  const lastDay = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0),
  ).getUTCDate();
  return now.getUTCDate() === Math.min(schedule.day, lastDay)
    ? previousMonth(now)
    : null;
}

/** How a report talks about its period, in French or English. */
export type PeriodWords = {
  label: string;
  inPeriod: string;
  ofPeriod: string;
  prev: string;
  thisPeriod: string;
  overPeriod: string;
  prevColumn: string;
};

export function periodWords(
  period: ReportMonth,
  language: "fr" | "en",
): PeriodWords {
  const locale = language === "fr" ? "fr-BE" : "en-GB";
  const start = Date.parse(period.range.startDate);
  const end = Date.parse(period.range.endDate);
  if (period.kind === "monthly") {
    const label = new Intl.DateTimeFormat(locale, {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(start);
    return language === "fr"
      ? {
          label,
          inPeriod: `en ${label}`,
          ofPeriod: `de ${label}`,
          prev: "au mois précédent",
          thisPeriod: "ce mois-ci",
          overPeriod: "sur le mois",
          prevColumn: "Mois précédent",
        }
      : {
          label,
          inPeriod: `in ${label}`,
          ofPeriod: `for ${label}`,
          prev: "the month before",
          thisPeriod: "this month",
          overPeriod: "over the month",
          prevColumn: "Month before",
        };
  }
  const day = (time: number) =>
    new Intl.DateTimeFormat(locale, { day: "numeric", timeZone: "UTC" }).format(
      time,
    );
  const dayMonth = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(end);
  const sameMonth =
    new Date(start).getUTCMonth() === new Date(end).getUTCMonth();
  const first = sameMonth
    ? day(start)
    : new Intl.DateTimeFormat(locale, {
        day: "numeric",
        month: "short",
        timeZone: "UTC",
      }).format(start);
  const label = `${first} – ${dayMonth}`;
  return language === "fr"
    ? {
        label,
        inPeriod: `du ${first} au ${dayMonth}`,
        ofPeriod: `de la semaine du ${first} au ${dayMonth}`,
        prev: "à la semaine précédente",
        thisPeriod: "cette semaine",
        overPeriod: "sur la semaine",
        prevColumn: "Semaine précédente",
      }
    : {
        label,
        inPeriod: `from ${first} to ${dayMonth}`,
        ofPeriod: `for the week of ${label}`,
        prev: "the week before",
        thisPeriod: "this week",
        overPeriod: "over the week",
        prevColumn: "Week before",
      };
}
