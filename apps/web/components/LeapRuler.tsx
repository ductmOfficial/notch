import type { CSSProperties } from "react";

import type { Translate } from "../lib/i18n/messages";
import { LEAPS, RULER_WEEKS, weeksSinceDueExact } from "../lib/leap-weeks";
import { Icon } from "./icons";
import { Card } from "./ui";

const WEEKS_PER_ROW = 7;
const ROWS = Array.from({ length: RULER_WEEKS / WEEKS_PER_ROW }, (_, r) => r * WEEKS_PER_ROW);

/** Position of `week` inside the row that starts at `from`, as a CSS percentage. */
const at = (week: number, from: number) => `${String(((week - from) / WEEKS_PER_ROW) * 100)}%`;

/**
 * Today on the ruler: a triangle pointing down at the bar's top edge, so it never covers the
 * leap's number inside the bar. Outlined in the surface color.
 */
function TodayMark({ className, style }: { className: string; style?: CSSProperties }) {
  return (
    <svg
      viewBox="0 0 16 12"
      width={16}
      height={12}
      className={`fill-on-surface stroke-surface ${className}`}
      style={style}
    >
      <path d="M2 1.5h12L8 10.5z" strokeWidth={2} strokeLinejoin="round" paintOrder="stroke" />
    </svg>
  );
}

/**
 * Weeks 0 to 77 from the due date, seven to a row: the fussy periods dark, the calmer
 * stretches light, and a line for today. The list below says the same in words, so the
 * drawing is hidden from screen readers.
 */
export function LeapRuler({ dueDate, today, t }: { dueDate: string; today: string; t: Translate }) {
  const now = weeksSinceDueExact(dueDate, today);
  const showToday = now >= 0 && now <= RULER_WEEKS;
  return (
    <Card tone="outlined" className="space-y-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h2 className="title-medium">{t("leaps.ruler")}</h2>
        <ul className="body-small flex flex-wrap gap-x-4 gap-y-1 text-on-surface-variant">
          <li className="inline-flex items-center gap-1.5">
            <span className="inline-flex h-4 w-6 items-center justify-center rounded-full bg-primary text-on-primary">
              <Icon name="cloud" size={12} />
            </span>
            {t("leaps.rulerFussy")}
          </li>
          <li className="inline-flex items-center gap-1.5">
            <span className="inline-flex h-4 w-6 items-center justify-center rounded-full bg-tertiary-container text-on-tertiary-container">
              <Icon name="sunny" size={12} />
            </span>
            {t("leaps.rulerCalm")}
          </li>
          {showToday && (
            <li className="inline-flex items-center gap-1.5">
              <TodayMark className="shrink-0" />
              {t("leaps.rulerToday", { week: Math.floor(now) })}
            </li>
          )}
        </ul>
      </div>
      <div aria-hidden="true" className="grid gap-x-8 gap-y-4 pt-2 md:grid-cols-2 lg:grid-cols-1">
        {ROWS.map((from) => {
          const to = from + WEEKS_PER_ROW;
          return (
            <div key={from} className="px-2">
              <div className="relative h-7">
                <div className="absolute inset-x-0 inset-y-1 rounded-full bg-tertiary-container" />
                {LEAPS.filter((l) => l.endWeek > from && l.startWeek < to).map((l) => {
                  const start = Math.max(l.startWeek, from);
                  const end = Math.min(l.endWeek, to);
                  return (
                    <div
                      key={l.n}
                      className="label-small absolute inset-y-1 flex items-center justify-center gap-0.5 rounded-full bg-primary text-on-primary"
                      style={{ left: at(start, from), width: at(end, start) }}
                    >
                      {end - start >= 1 && <Icon name="cloud" size={14} />}
                      {end - start >= 2 && l.n}
                    </div>
                  );
                })}
                {showToday && now >= from && now < to && (
                  <TodayMark
                    className="absolute -top-1.5 -translate-x-1/2"
                    style={{ left: at(now, from) }}
                  />
                )}
              </div>
              <div className="body-small relative h-5 tabular-nums text-on-surface-variant">
                {Array.from({ length: WEEKS_PER_ROW + 1 }, (_, i) => from + i).map((week) => (
                  <span
                    key={week}
                    className="absolute -translate-x-1/2"
                    style={{ left: at(week, from) }}
                  >
                    {week}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
