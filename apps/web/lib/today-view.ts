import { type AppointmentState, type DiseaseCode, tcmrOverview } from "@notch/vaccines";

import { addMonthsTo, ageInMonths } from "./format";
import { daysBetween, type ScheduledLeap } from "./leap-weeks";

/** How far ahead Today looks: the strip of the next 30 days and the countdown ring. */
export const TODAY_WINDOW_DAYS = 30;

/**
 * How full the countdown ring around the next appointment is: it fills over the last 30 days,
 * so it is full on the day and when overdue, and empty a month or more ahead.
 */
export function countdownFraction(daysUntil: number, window = TODAY_WINDOW_DAYS): number {
  if (daysUntil <= 0) return 1;
  return 1 - Math.min(daysUntil, window) / window;
}

export interface Sparkline {
  /** SVG polyline points, "x,y x,y …". */
  readonly points: string;
  /** Where the latest value sits, for a dot at the end of the line. */
  readonly last: { readonly x: number; readonly y: number };
}

/**
 * A small trend line of the latest values, oldest first, in a `width` × `height` box with
 * `pad` around it. Undefined with fewer than two values: one point is not a trend.
 */
export function sparkline(
  values: readonly number[],
  { width = 120, height = 40, pad = 4, take = 8 } = {},
): Sparkline | undefined {
  const recent = values.slice(-take);
  if (recent.length < 2) return undefined;
  const min = Math.min(...recent);
  const max = Math.max(...recent);
  const span = max - min || 1;
  const step = (width - 2 * pad) / (recent.length - 1);
  const coords = recent.map((v, i) => {
    const x = pad + i * step;
    // A flat series sits in the middle rather than on the floor.
    const y = max === min ? height / 2 : height - pad - ((v - min) / span) * (height - 2 * pad);
    return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
  });
  const last = coords.at(-1) ?? { x: 0, y: 0 };
  return { points: coords.map((c) => `${String(c.x)},${String(c.y)}`).join(" "), last };
}

/** The z-score of the 3rd and 97th percentiles. */
const Z_P97 = 1.881;
const Z_RANGE = 3;

/** Where a z-score sits on the percentile bar, in percent: −3 SD on the left, +3 SD on the right. */
export function percentilePosition(z: number): number {
  const clamped = Math.max(-Z_RANGE, Math.min(Z_RANGE, z));
  return Math.round(((clamped + Z_RANGE) / (2 * Z_RANGE)) * 1000) / 10;
}

/** The marks under the percentile bar; the band between P3 and P97 is drawn as the usual range. */
export const PERCENTILE_TICKS = [
  { label: "P3", at: percentilePosition(-Z_P97) },
  { label: "P50", at: percentilePosition(0) },
  { label: "P97", at: percentilePosition(Z_P97) },
] as const;

export type TodayEvent =
  | {
      readonly kind: "dose";
      readonly date: string;
      readonly days: number;
      readonly productCode: string;
      readonly doseNo: number;
    }
  | {
      readonly kind: "leapStart" | "leapEnd";
      readonly date: string;
      readonly days: number;
      readonly leap: number;
    }
  | {
      readonly kind: "birthday";
      readonly date: string;
      readonly days: number;
      readonly months: number;
    };

/**
 * The child's next month birthday, within the window: every month until two years, then
 * every year. Undefined before birth or when the next one is too far.
 */
export function nextBirthday(
  birthDate: string,
  today: string,
  window = TODAY_WINDOW_DAYS,
): TodayEvent | undefined {
  if (today < birthDate) return undefined;
  const age = ageInMonths(birthDate, today);
  let months = age > 0 && addMonthsTo(birthDate, age) === today ? age : age + 1;
  if (months > 24) months = Math.ceil(months / 12) * 12;
  const date = addMonthsTo(birthDate, months);
  const days = daysBetween(today, date);
  if (days > window) return undefined;
  return { kind: "birthday", date, days, months };
}

/**
 * What happens in the next 30 days, soonest first: booked doses (overdue ones are on the
 * appointment card instead), the start or end of a leap, and the next month birthday.
 */
export function upcomingEvents({
  today,
  birthDate,
  appointments,
  leaps,
  window = TODAY_WINDOW_DAYS,
}: {
  today: string;
  birthDate: string;
  appointments: readonly AppointmentState[];
  leaps: readonly ScheduledLeap[];
  window?: number;
}): TodayEvent[] {
  const within = (days: number) => days >= 0 && days <= window;
  const events: TodayEvent[] = [];
  for (const a of appointments) {
    if (a.dueOn && a.daysUntil !== undefined && within(a.daysUntil))
      events.push({
        kind: "dose",
        date: a.dueOn,
        days: a.daysUntil,
        productCode: a.productCode,
        doseNo: a.doseNo,
      });
  }
  for (const leap of leaps) {
    const startDays = daysBetween(today, leap.start);
    const endDays = daysBetween(today, leap.end);
    if (leap.status === "upcoming" && within(startDays))
      events.push({ kind: "leapStart", date: leap.start, days: startDays, leap: leap.n });
    if (leap.status === "now" && within(endDays))
      events.push({ kind: "leapEnd", date: leap.end, days: endDays, leap: leap.n });
  }
  const birthday = nextBirthday(birthDate, today, window);
  if (birthday) events.push(birthday);
  return events.toSorted((a, b) => a.days - b.days);
}

/**
 * Rows for the marks on the strip, so marks closer than `gap` percent do not cover each
 * other: each mark takes the first row where it clears the one before it.
 */
export function stripRows(days: readonly number[], window = TODAY_WINDOW_DAYS, gap = 7): number[] {
  const lastInRow: number[] = [];
  return days.map((d) => {
    const at = (d / window) * 100;
    let row = lastInRow.findIndex((last) => at - last >= gap);
    if (row === -1) row = lastInRow.length;
    lastInRow[row] = at;
    return row;
  });
}

export interface VaccinationProgress {
  readonly given: number;
  /** Booked and not given yet, with or without a date. */
  readonly planned: number;
  /** Share of the given doses among given and booked ones; 0 when there are none. */
  readonly fraction: number;
}

export function vaccinationProgress(given: number, planned: number): VaccinationProgress {
  const total = given + planned;
  return { given, planned, fraction: total === 0 ? 0 : given / total };
}

/** Days without a measurement before Today reminds: monthly until two years, then quarterly. */
export function measureEvery(birthDate: string, today: string): number {
  return ageInMonths(birthDate, today) < 24 ? 30 : 90;
}

/**
 * Days since the latest measurement when it is past `measureEvery`; undefined while recent,
 * and without any measurement (Today then shows the first-measurement card instead).
 */
export function measureReminder(
  measuredOn: readonly string[],
  birthDate: string,
  today: string,
): number | undefined {
  const last = measuredOn.reduce<string | undefined>((a, b) => (!a || b > a ? b : a), undefined);
  if (!last) return undefined;
  const days = daysBetween(last, today);
  return days > measureEvery(birthDate, today) ? days : undefined;
}

export interface MissingTcmrDose {
  readonly disease: DiseaseCode;
  readonly doseNo: number;
  readonly ageMonths: number;
}

/** Doses of the national schedule due by the child's age with no matching dose in the book. */
export function missingTcmr(
  dosesPerDisease: ReadonlyMap<DiseaseCode, number>,
  birthDate: string,
  today: string,
): MissingTcmrDose[] {
  return tcmrOverview(dosesPerDisease, ageInMonths(birthDate, today))
    .filter((g) => g.reached)
    .flatMap((g) =>
      g.rows
        .filter((r) => !r.recorded)
        .map((r) => ({ disease: r.disease, doseNo: r.doseNo, ageMonths: g.ageMonths })),
    );
}

interface MemoryMilestone {
  readonly id: string;
  readonly title: string;
  readonly happenedOn: string;
}

export interface Memories<M extends MemoryMilestone> {
  /** The latest milestone up to today. */
  readonly latest: M;
  /** A milestone from this very day a whole number of months ago, the furthest back first. */
  readonly onThisDay: { readonly milestone: M; readonly months: number } | undefined;
}

/** The milestones worth a look on Today; undefined before the first one. */
export function memories<M extends MemoryMilestone>(
  milestones: readonly M[],
  today: string,
): Memories<M> | undefined {
  const past = milestones
    .filter((m) => m.happenedOn <= today)
    .toSorted((a, b) => b.happenedOn.localeCompare(a.happenedOn));
  const latest = past[0];
  if (!latest) return undefined;
  let onThisDay: Memories<M>["onThisDay"];
  for (const milestone of past) {
    const months = ageInMonths(milestone.happenedOn, today);
    if (months >= 1 && addMonthsTo(milestone.happenedOn, months) === today)
      onThisDay = { milestone, months };
  }
  return { latest, onThisDay };
}
