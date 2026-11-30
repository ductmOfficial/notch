/**
 * Leap weeks ("tuần khủng hoảng"): ten fussy periods in the first eighteen months when many
 * babies are fussier, clingier and sleep less, then show new skills, with calmer stretches
 * between them. Weeks count from the due date, not the birth date, and follow the chart
 * popular with Vietnamese parents: each fussy period starts and ends in the middle of a week,
 * and is known by the week usually quoted for it (5, 8, 12, 19…), which falls inside the
 * period or just after it. Notch shows the period itself rather than a single "peak".
 *
 * It is a reference from observation, not a developmental milestone: babies differ and the
 * timing has not held up well in later studies. Notch shows it as such and never says a
 * child is early or late.
 */

/** Weeks from the due date: the fussy period, and the week usually quoted for the leap. */
export interface Leap {
  readonly n: number;
  readonly startWeek: number;
  readonly endWeek: number;
  readonly week: number;
}

const PERIODS: readonly (readonly [start: number, end: number, week: number])[] = [
  [4.5, 5.5, 5],
  [7.5, 9.5, 8],
  [11.5, 12.5, 12],
  [14.5, 19.5, 19],
  [22.5, 26.5, 26],
  [33.5, 37.5, 37],
  [41.5, 46.5, 46],
  [50.5, 54.5, 55],
  [59.5, 64.5, 64],
  [71.5, 75.5, 75],
];

export const LEAPS: readonly Leap[] = PERIODS.map(([startWeek, endWeek, week], i) => ({
  n: i + 1,
  startWeek,
  endWeek,
  week,
}));

/** The ruler on the leaps page runs to the end of the week after the last leap. */
export const RULER_WEEKS = 77;

export type LeapStatus = "past" | "now" | "upcoming";

export interface ScheduledLeap extends Leap {
  /** ISO dates: the first and last day of the fussy period. */
  readonly start: string;
  readonly end: string;
  readonly status: LeapStatus;
}

const DAY_MS = 86_400_000;
const toTime = (date: string) => Date.parse(`${date}T00:00:00Z`);
const addDays = (date: string, days: number) =>
  new Date(toTime(date) + days * DAY_MS).toISOString().slice(0, 10);

/** Whole days from `from` to `to` (negative when `to` comes first). */
export const daysBetween = (from: string, to: string): number =>
  Math.round((toTime(to) - toTime(from)) / DAY_MS);

/** Weeks since the due date on `today`, with the fraction; negative before it. */
export const weeksSinceDueExact = (dueDate: string, today: string): number =>
  daysBetween(dueDate, today) / 7;

/** Completed weeks since the due date on `today`; negative before it. */
export const weeksSinceDue = (dueDate: string, today: string): number =>
  Math.floor(weeksSinceDueExact(dueDate, today));

/** The ten periods on the calendar of a child due on `dueDate`, as seen on `today`. */
export function leapSchedule(dueDate: string, today: string): ScheduledLeap[] {
  return LEAPS.map((leap) => {
    const start = addDays(dueDate, Math.round(leap.startWeek * 7));
    const end = addDays(dueDate, Math.round(leap.endWeek * 7));
    const status: LeapStatus = today > end ? "past" : today >= start ? "now" : "upcoming";
    return { ...leap, start, end, status };
  });
}

/** The period going on, if any. */
export const currentLeap = (dueDate: string, today: string): ScheduledLeap | undefined =>
  leapSchedule(dueDate, today).find((l) => l.status === "now");

/** The next period to come, if any is left. */
export const nextLeap = (dueDate: string, today: string): ScheduledLeap | undefined =>
  leapSchedule(dueDate, today).find((l) => l.status === "upcoming");

/** Days before a period when Today mentions it is coming. */
export const HEADS_UP_DAYS = 7;

/** The next period when it starts within `HEADS_UP_DAYS`, so parents are not told too early. */
export function comingLeap(dueDate: string, today: string): ScheduledLeap | undefined {
  const next = nextLeap(dueDate, today);
  return next && daysBetween(today, next.start) <= HEADS_UP_DAYS ? next : undefined;
}
