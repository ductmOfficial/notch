import Link from "next/link";

import type { Translate } from "../../lib/i18n/messages";
import { Icon } from "../icons";

/**
 * A quiet line above the growth cards when the last measurement is getting old. Only shown
 * past the usual interval, so Today does not always carry a warning.
 */
export function MeasureReminder({
  days,
  young,
  childId,
  t,
  className = "",
}: {
  days: number;
  /** Under two years: measured monthly rather than every few months. */
  young: boolean;
  childId: string;
  t: Translate;
  className?: string;
}) {
  return (
    <section
      aria-label={t("today.measureReminder", { days })}
      className={`flex flex-wrap items-center gap-x-4 gap-y-2 rounded-m3-md bg-warning-container px-5 py-3 text-on-warning-container ${className}`}
    >
      <Icon name="scale" size={22} />
      <div className="min-w-0 flex-1">
        <p className="title-small tabular-nums">{t("today.measureReminder", { days })}</p>
        <p className="body-small">
          {t(young ? "today.measureHintYoung" : "today.measureHintOlder")}
        </p>
      </div>
      <Link
        href={`/growth/new?child=${childId}`}
        className="editor-only state-layer label-large inline-flex h-10 items-center gap-2 rounded-full border border-current px-4"
      >
        <Icon name="add" size={18} />
        {t("today.addMeasurement")}
      </Link>
    </section>
  );
}
