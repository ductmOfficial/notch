import type { GrowthLevel } from "@notch/growth";
import Link from "next/link";

import { formatDate, formatNumber } from "../../lib/format";
import type { GrowthReading } from "../../lib/growth-assessment";
import { type ChartPoint, INDICATORS } from "../../lib/growth-chart";
import type { Locale, Translate } from "../../lib/i18n/messages";
import { PERCENTILE_TICKS, percentilePosition, sparkline } from "../../lib/today-view";
import { Icon } from "../icons";
import { type CardMotifProps } from "../Motifs";
import { Badge, Card } from "../ui";

const TONES = { normal: "done", watch: "soon", doctor: "overdue" } as const satisfies Record<
  GrowthLevel,
  string
>;

const P3 = PERCENTILE_TICKS[0].at;
const P97 = PERCENTILE_TICKS[2].at;

/**
 * Where the latest value sits among children of the same age, on a bar from −3 to +3 SD with
 * the usual range (P3 to P97) shaded. A reference under the WHO label, never the headline.
 */
function PercentileBar({ z, percentile, t }: { z: number; percentile: number; t: Translate }) {
  const p = Math.round(percentile);
  return (
    <div role="img" aria-label={t("today.percentileBar", { p })} className="pt-1">
      <p
        aria-hidden="true"
        className="label-medium mb-1.5 flex justify-between text-on-surface-variant"
      >
        <span className="tabular-nums">{t("today.percentile", { p })}</span>
        <span>{t("today.percentileNote")}</span>
      </p>
      <div aria-hidden="true" className="relative h-1.5 rounded-full bg-warning-container">
        <div
          className="absolute inset-y-0 bg-success-container"
          style={{ left: `${String(P3)}%`, right: `${String(100 - P97)}%` }}
        />
        <div
          className="absolute -top-1 h-3.5 w-1 -translate-x-1/2 rounded-full bg-on-surface ring-2 ring-surface-container-highest"
          style={{ left: `${String(percentilePosition(z))}%` }}
        />
      </div>
      <div aria-hidden="true" className="relative mt-1 h-4">
        {PERCENTILE_TICKS.map((tick) => (
          <span
            key={tick.label}
            className="label-medium absolute -translate-x-1/2 text-on-surface-variant"
            style={{ left: `${String(tick.at)}%` }}
          >
            {tick.label}
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * The latest weight or length: the value with its trend line, the WHO label first, then the
 * change since the previous measurement and the percentile bar as a reference.
 */
export function GrowthCard({
  indicator,
  points,
  reading,
  motif,
  childId,
  t,
  locale,
  className = "",
}: {
  indicator: "weight" | "length";
  points: readonly ChartPoint[];
  reading: GrowthReading | undefined;
  motif: CardMotifProps;
  childId: string;
  t: Translate;
  locale: Locale;
  className?: string;
}) {
  const info = INDICATORS[indicator];
  const point = points.at(-1);
  if (!point) return null;
  const previous = points.at(-2);
  const line = sparkline(points.map((p) => p.value));
  let delta: string | undefined;
  if (previous) {
    // Approximate values still give a useful change, marked as approximate.
    const approx = previous.estimated || point.estimated ? "≈ " : "";
    const diff = point.value - previous.value;
    const sign = diff > 0 ? "+" : diff < 0 ? "−" : "±";
    delta = t("today.sincePrevious", {
      delta: `${approx}${sign}${formatNumber(Math.abs(diff), info.digits, locale)} ${info.unit}`,
    });
  }

  return (
    <Card motif={motif} tone="filled" className={`flex flex-col gap-2 p-5 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="title-small flex items-center gap-2 text-on-surface-variant">
          <Icon name={indicator === "weight" ? "scale" : "straighten"} size={20} />
          {t(info.labelKey)}
        </h2>
        {reading && <Badge tone={TONES[reading.statusLevel]}>{reading.label}</Badge>}
      </div>
      <div className="flex items-end justify-between gap-3">
        <p className="display-small tabular-nums">
          {point.estimated ? "≈" : ""}
          {formatNumber(point.value, info.digits, locale)}
          <span className="title-medium text-on-surface-variant"> {info.unit}</span>
        </p>
        {line && (
          <svg
            width="120"
            height="40"
            viewBox="0 0 120 40"
            aria-hidden="true"
            className="mb-2 shrink-0 overflow-visible"
          >
            <polyline
              points={line.points}
              fill="none"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="stroke-primary"
            />
            <circle cx={line.last.x} cy={line.last.y} r="4" className="fill-primary" />
          </svg>
        )}
      </div>
      <p className="body-small tabular-nums text-on-surface-variant">
        {t("today.measuredOn", { date: formatDate(point.date, locale) })}
        {delta && ` · ${delta}`}
      </p>
      {reading?.range && <p className="body-small tabular-nums">{reading.range}</p>}
      {reading?.change && <p className="body-small tabular-nums">{reading.change}</p>}
      {reading && reading.level !== "normal" && <p className="body-medium">{reading.advice}</p>}
      {point.z !== undefined && point.percentile !== undefined && (
        <PercentileBar z={point.z} percentile={point.percentile} t={t} />
      )}
      <Link
        href={`/growth?child=${childId}#chart-${indicator}`}
        className="state-layer label-large -mx-3 mt-auto inline-flex h-10 w-fit items-center gap-1 rounded-full px-3 text-primary"
      >
        {t("today.seeChart")}
        <Icon name="chevronRight" size={18} />
      </Link>
    </Card>
  );
}
