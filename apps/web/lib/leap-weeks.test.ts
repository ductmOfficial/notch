import { describe, expect, it } from "vitest";

import {
  comingLeap,
  currentLeap,
  daysBetween,
  LEAPS,
  leapSchedule,
  nextLeap,
  RULER_WEEKS,
  weeksSinceDue,
  weeksSinceDueExact,
} from "./leap-weeks";

const DUE = "2030-03-22";

describe("LEAPS", () => {
  it("has ten periods in half weeks that do not overlap and fit the ruler", () => {
    expect(LEAPS.map((l) => l.week)).toEqual([5, 8, 12, 19, 26, 37, 46, 55, 64, 75]);
    for (const [i, leap] of LEAPS.entries()) {
      expect(leap.startWeek % 1).toBe(0.5);
      expect(leap.endWeek % 1).toBe(0.5);
      expect(leap.endWeek).toBeGreaterThan(leap.startWeek);
      // The quoted week falls inside the period or just after it.
      expect(leap.week).toBeGreaterThan(leap.startWeek);
      expect(leap.week).toBeLessThanOrEqual(leap.endWeek + 0.5);
      const next = LEAPS[i + 1];
      if (next) expect(leap.endWeek).toBeLessThan(next.startWeek);
    }
    expect(LEAPS.at(-1)?.endWeek).toBeLessThan(RULER_WEEKS);
  });
});

describe("leapSchedule", () => {
  it("dates each period from the due date, rounding half weeks to whole days", () => {
    const sixth = leapSchedule(DUE, DUE)[5];
    // 33.5 weeks = 234.5 days, rounded to 235; 37.5 weeks = 262.5, rounded to 263.
    expect(sixth).toMatchObject({ n: 6, start: "2030-11-12", end: "2030-12-10", week: 37 });
    expect(leapSchedule(DUE, DUE)[0]).toMatchObject({ start: "2030-04-23", end: "2030-04-30" });
    expect(leapSchedule(DUE, DUE).every((l) => l.status === "upcoming")).toBe(true);
  });

  it("marks what is past, going on and to come", () => {
    // Week 36 after the due date: inside the sixth period (weeks 33.5 to 37.5).
    const schedule = leapSchedule(DUE, "2030-11-30");
    expect(schedule.map((l) => l.status)).toEqual([
      ...Array<string>(5).fill("past"),
      "now",
      ...Array<string>(4).fill("upcoming"),
    ]);
    expect(currentLeap(DUE, "2030-11-30")?.n).toBe(6);
    expect(nextLeap(DUE, "2030-11-30")?.n).toBe(7);
  });

  it("includes the first and last day of a period", () => {
    expect(currentLeap(DUE, "2030-11-12")?.n).toBe(6);
    expect(currentLeap(DUE, "2030-12-10")?.n).toBe(6);
    expect(currentLeap(DUE, "2030-11-11")).toBeUndefined();
    expect(currentLeap(DUE, "2030-12-11")).toBeUndefined();
  });

  it("has nothing left after the tenth", () => {
    expect(currentLeap(DUE, "2032-01-01")).toBeUndefined();
    expect(nextLeap(DUE, "2032-01-01")).toBeUndefined();
    expect(comingLeap(DUE, "2032-01-01")).toBeUndefined();
  });
});

describe("comingLeap", () => {
  it("mentions the next period only in the week before it", () => {
    // The sixth starts on 2030-11-12.
    expect(comingLeap(DUE, "2030-11-05")?.n).toBe(6);
    expect(comingLeap(DUE, "2030-11-11")?.n).toBe(6);
    expect(comingLeap(DUE, "2030-11-04")).toBeUndefined();
    expect(comingLeap(DUE, "2030-11-12")).toBeUndefined();
  });
});

describe("weeks and days", () => {
  it("counts weeks from the due date, negative before it", () => {
    expect(weeksSinceDue(DUE, "2030-11-30")).toBe(36);
    expect(weeksSinceDueExact(DUE, "2030-03-25")).toBeCloseTo(3 / 7);
    expect(weeksSinceDue(DUE, DUE)).toBe(0);
    expect(weeksSinceDue(DUE, "2030-03-15")).toBe(-1);
    expect(daysBetween("2030-11-30", "2030-12-06")).toBe(6);
    expect(daysBetween("2030-12-06", "2030-11-30")).toBe(-6);
  });
});
