import type { AppointmentState } from "@notch/vaccines";
import { describe, expect, it } from "vitest";

import { addMonthsTo } from "./format";
import { leapSchedule } from "./leap-weeks";
import {
  countdownFraction,
  measureReminder,
  memories,
  missingTcmr,
  nextBirthday,
  PERCENTILE_TICKS,
  percentilePosition,
  sparkline,
  stripRows,
  upcomingEvents,
  vaccinationProgress,
} from "./today-view";

const BIRTH = "2030-03-15";

const appointment = (dueOn: string | null, daysUntil: number | undefined): AppointmentState => ({
  productCode: "vaxigrip",
  doseNo: 1,
  dueOn,
  status: daysUntil === undefined ? "undated" : daysUntil < 0 ? "overdue" : "upcoming",
  daysUntil,
  givenOn: undefined,
});

describe("countdownFraction", () => {
  it("fills over the last 30 days and stays full on the day and after", () => {
    expect(countdownFraction(45)).toBe(0);
    expect(countdownFraction(30)).toBe(0);
    expect(countdownFraction(15)).toBe(0.5);
    expect(countdownFraction(0)).toBe(1);
    expect(countdownFraction(-4)).toBe(1);
  });
});

describe("sparkline", () => {
  it("needs two values", () => {
    expect(sparkline([])).toBeUndefined();
    expect(sparkline([7.2])).toBeUndefined();
  });

  it("runs from the lowest to the highest value inside the padding", () => {
    const line = sparkline([1, 2, 3], { width: 100, height: 20, pad: 0 });
    expect(line?.points).toBe("0,20 50,10 100,0");
    expect(line?.last).toEqual({ x: 100, y: 0 });
  });

  it("keeps the latest values and puts a flat series in the middle", () => {
    const line = sparkline([9, 5, 5, 5], { width: 30, height: 20, pad: 0, take: 3 });
    expect(line?.points).toBe("0,10 15,10 30,10");
  });
});

describe("percentilePosition", () => {
  it("maps −3 to +3 SD onto the bar and clamps beyond", () => {
    expect(percentilePosition(0)).toBe(50);
    expect(percentilePosition(-3)).toBe(0);
    expect(percentilePosition(5)).toBe(100);
    expect(PERCENTILE_TICKS.map((t) => t.at)).toEqual([18.7, 50, 81.4]);
  });
});

describe("nextBirthday", () => {
  it("is the next month birthday, or today's", () => {
    expect(nextBirthday(BIRTH, "2030-05-02")).toEqual({
      kind: "birthday",
      date: "2030-05-15",
      days: 13,
      months: 2,
    });
    expect(nextBirthday(BIRTH, "2030-05-15")).toMatchObject({ days: 0, months: 2 });
  });

  it("clamps to the end of a short month", () => {
    expect(nextBirthday("2030-01-31", "2030-02-10")).toMatchObject({ date: "2030-02-28" });
  });

  it("is monthly until two years, then yearly, and never before birth", () => {
    expect(nextBirthday(BIRTH, addMonthsTo(BIRTH, 24))).toMatchObject({ months: 24 });
    expect(nextBirthday(BIRTH, addMonthsTo(BIRTH, 25))).toBeUndefined();
    expect(nextBirthday(BIRTH, addMonthsTo(BIRTH, 35))).toMatchObject({ months: 36 });
    expect(nextBirthday(BIRTH, "2030-03-01")).toBeUndefined();
  });

  it("stays within the window", () => {
    expect(nextBirthday(BIRTH, "2030-04-01", 10)).toBeUndefined();
  });
});

describe("upcomingEvents", () => {
  it("puts doses, leap dates and the birthday of the next 30 days in order", () => {
    const due = BIRTH;
    // Week 36 after the due date: leap 6 ends on 3 December, leap 7 starts on 31 December.
    const today = "2030-11-25";
    const events = upcomingEvents({
      today,
      birthDate: BIRTH,
      appointments: [
        appointment("2030-11-20", -5),
        appointment("2030-12-05", 10),
        appointment("2031-02-01", 68),
        appointment(null, undefined),
      ],
      leaps: leapSchedule(due, today),
    });
    expect(events.map((e) => [e.kind, e.date])).toEqual([
      ["leapEnd", "2030-12-03"],
      ["dose", "2030-12-05"],
      ["birthday", "2030-12-15"],
    ]);
  });

  it("mentions a leap about to start", () => {
    const today = "2030-12-28";
    const events = upcomingEvents({
      today,
      birthDate: BIRTH,
      appointments: [],
      leaps: leapSchedule(BIRTH, today),
    });
    expect(events[0]).toMatchObject({ kind: "leapStart", leap: 7, date: "2030-12-31", days: 3 });
  });
});

describe("stripRows", () => {
  it("moves a mark to the next row when it would cover the one before", () => {
    expect(stripRows([0, 1, 2, 10, 20, 21])).toEqual([0, 1, 2, 0, 0, 1]);
  });
});

describe("vaccinationProgress", () => {
  it("is the share of given doses", () => {
    expect(vaccinationProgress(15, 5)).toEqual({ given: 15, planned: 5, fraction: 0.75 });
    expect(vaccinationProgress(0, 0).fraction).toBe(0);
  });
});

describe("measureReminder", () => {
  it("speaks up after 30 days under two years and after 90 days later", () => {
    expect(measureReminder([], BIRTH, "2030-09-01")).toBeUndefined();
    expect(measureReminder(["2030-07-01", "2030-08-02"], BIRTH, "2030-09-01")).toBeUndefined();
    expect(measureReminder(["2030-08-01", "2030-07-01"], BIRTH, "2030-09-01")).toBe(31);
    expect(measureReminder(["2032-04-01"], BIRTH, "2032-06-01")).toBeUndefined();
    expect(measureReminder(["2032-04-01"], BIRTH, "2032-07-01")).toBe(91);
  });
});

describe("missingTcmr", () => {
  it("lists the national doses due by the child's age that the book does not have", () => {
    const none = missingTcmr(new Map(), BIRTH, "2030-03-20");
    expect(none.length).toBeGreaterThan(0);
    expect(none.every((d) => d.ageMonths === 0)).toBe(true);
    const later = missingTcmr(new Map(), BIRTH, "2031-03-20");
    expect(later.length).toBeGreaterThan(none.length);
    expect(later.every((d) => d.ageMonths <= 12)).toBe(true);
    const counts = new Map(later.map((d) => [d.disease, 9]));
    expect(missingTcmr(counts, BIRTH, "2031-03-20")).toEqual([]);
  });
});

describe("memories", () => {
  const m = (id: string, happenedOn: string) => ({ id, title: id, happenedOn });

  it("is the latest milestone and one from this day months ago", () => {
    const result = memories(
      [
        m("smile", "2030-04-20"),
        m("roll", "2030-07-20"),
        m("stand", "2031-02-02"),
        m("soon", "2031-05-01"),
      ],
      "2031-04-20",
    );
    expect(result?.latest.id).toBe("stand");
    expect(result?.onThisDay).toEqual({ milestone: m("smile", "2030-04-20"), months: 12 });
  });

  it("has no memory of today itself, and nothing before the first milestone", () => {
    expect(memories([m("today", "2031-04-20")], "2031-04-20")?.onThisDay).toBeUndefined();
    expect(memories([], "2031-04-20")).toBeUndefined();
  });
});
