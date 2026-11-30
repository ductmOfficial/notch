import Link from "next/link";

import { formatDate } from "../lib/format";
import type { Locale, MessageKey, Translate } from "../lib/i18n/messages";
import { daysBetween, type ScheduledLeap } from "../lib/leap-weeks";
import { Icon } from "./icons";
import { Card } from "./ui";

/** The name of a leap in the page's language. */
export const leapName = (n: number, t: Translate): string =>
  t(`leaps.name.${String(n)}` as MessageKey);

/** A period going on: its dates and how long it has left. */
export function periodLine(leap: ScheduledLeap, today: string, t: Translate, locale: Locale) {
  const dates = { start: formatDate(leap.start, locale), end: formatDate(leap.end, locale) };
  const days = daysBetween(today, leap.end);
  return days > 0 ? t("leaps.until", { ...dates, days }) : t("leaps.endsToday", dates);
}

/**
 * On Today, only while a leap is going on, or in the week before the next one: which one,
 * its dates and what parents may notice. A reference, never an assessment.
 */
export function LeapCard({
  leap,
  childName,
  childId,
  today,
  t,
  locale,
  className = "",
}: {
  leap: ScheduledLeap;
  childName: string;
  childId: string;
  today: string;
  t: Translate;
  locale: Locale;
  className?: string;
}) {
  const now = leap.status === "now";
  return (
    <Card tone={now ? "primary" : "outlined"} className={`flex flex-col gap-2 p-5 ${className}`}>
      <p className="flex flex-wrap items-center gap-2">
        <span
          className={`label-medium inline-flex h-6 items-center rounded-m3-sm px-2 ${now ? "bg-surface text-on-surface" : "bg-secondary-container text-on-secondary-container"}`}
        >
          {t("leaps.reference")}
        </span>
        <span className="label-large">{t("leaps.title")}</span>
      </p>
      <h2 className="title-large">
        {now
          ? t("leaps.now", { name: childName, n: leap.n, leap: leapName(leap.n, t) })
          : t("leaps.coming", { n: leap.n, leap: leapName(leap.n, t) })}
      </h2>
      <p className="body-medium">
        {now
          ? `${periodLine(leap, today, t, locale)} ${t("leaps.signs")}`
          : t("leaps.comingWhen", {
              date: formatDate(leap.start, locale),
              days: daysBetween(today, leap.start),
            })}
      </p>
      <Link
        href={`/leaps?child=${childId}`}
        className={`state-layer label-large -mx-3 inline-flex h-10 w-fit items-center gap-1 rounded-full px-3 ${now ? "" : "text-primary"}`}
      >
        {t("leaps.seeAll")}
        <Icon name="chevronRight" size={18} />
      </Link>
    </Card>
  );
}
