import type { Milestone } from "@notch/db";
import Link from "next/link";

import { formatDate } from "../../lib/format";
import type { Locale, Translate } from "../../lib/i18n/messages";
import type { Memories } from "../../lib/today-view";
import { Icon } from "../icons";
import { Card } from "../ui";

function onThisDayLabel(months: number, t: Translate) {
  if (months % 12 === 0) {
    const years = months / 12;
    return years === 1 ? t("today.onThisDayYear") : t("today.onThisDayYears", { n: years });
  }
  return months === 1 ? t("today.onThisDayMonth") : t("today.onThisDayMonths", { n: months });
}

/**
 * The latest milestone, and one from this very day months or years ago when there is one:
 * the warm corner of Today, apart from the health cards.
 */
export function MemoriesCard({
  memories,
  childId,
  childName,
  t,
  locale,
  className = "",
}: {
  memories: Memories<Milestone>;
  childId: string;
  childName: string;
  t: Translate;
  locale: Locale;
  className?: string;
}) {
  const { latest, onThisDay } = memories;
  // The latest milestone may itself be from this day months ago: then one block says both.
  const latestOnThisDay = onThisDay?.milestone.id === latest.id ? onThisDay : undefined;
  return (
    <Card
      motif={{ kind: "heart", place: "topRight", tilt: 15 }}
      tone="outlined"
      className={`flex flex-col gap-3 p-5 ${className}`}
    >
      <h2 className="title-small flex items-center gap-2 text-on-surface-variant">
        <Icon name="event" size={20} />
        {t("today.memories")}
      </h2>
      <div className="rounded-m3-md bg-tertiary-container p-3 text-on-tertiary-container">
        <p className="body-small tabular-nums">
          {latestOnThisDay
            ? onThisDayLabel(latestOnThisDay.months, t)
            : t("today.latestMilestone", { date: formatDate(latest.happenedOn, locale) })}
        </p>
        <p className="title-medium mt-0.5">{latest.title}</p>
      </div>
      {onThisDay && !latestOnThisDay && (
        <div className="rounded-m3-md bg-surface-container-high p-3">
          <p className="body-small text-on-surface-variant">
            {onThisDayLabel(onThisDay.months, t)}
          </p>
          <p className="body-large mt-0.5">{onThisDay.milestone.title}</p>
        </div>
      )}
      <Link
        href={`/child?child=${childId}`}
        className="state-layer label-large -mx-3 inline-flex h-10 w-fit items-center gap-1 rounded-full px-3 text-primary"
      >
        {t("today.seeChildPage", { name: childName })}
        <Icon name="chevronRight" size={18} />
      </Link>
    </Card>
  );
}
