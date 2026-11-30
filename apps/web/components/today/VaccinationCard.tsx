import Link from "next/link";

import type { Translate } from "../../lib/i18n/messages";
import { vaccinationProgress } from "../../lib/today-view";
import { Icon } from "../icons";
import { Card } from "../ui";
import { Ring } from "./Ring";

/**
 * The vaccination book at a glance: a ring of the doses given among those given and booked,
 * the appointments ahead and how many diseases have at least one dose.
 */
export function VaccinationCard({
  given,
  planned,
  open,
  overdue,
  diseases,
  tcmrMissing,
  t,
  className = "",
}: {
  given: number;
  /** Booked and not given, with or without a date. */
  planned: number;
  /** Booked with a date, overdue or ahead. */
  open: number;
  overdue: number;
  diseases: number;
  /** National-schedule doses due by age and not in the book, already worded. */
  tcmrMissing: readonly string[];
  t: Translate;
  className?: string;
}) {
  const progress = vaccinationProgress(given, planned);
  return (
    <Card
      motif={{ kind: "budOnLeaf", place: "right", tilt: -6 }}
      tone="outlined"
      className={`flex gap-5 p-5 ${tcmrMissing.length > 0 ? "items-start" : "items-center"} ${className}`}
    >
      <Ring
        fraction={progress.fraction}
        size={72}
        stroke={8}
        label={t("today.vaccinationRing", { given, total: given + planned })}
        className="text-success"
      >
        <span className="title-large tabular-nums text-on-surface">{given}</span>
      </Ring>
      <div className="min-w-0 space-y-1">
        <h2 className="title-small text-on-surface-variant">{t("today.vaccinations")}</h2>
        <p className="title-medium">{t("today.dosesGiven", { n: given })}</p>
        <p className="body-small text-on-surface-variant">
          {t("today.vaccinationDetail", { open, diseases })}
          {overdue > 0 ? t("today.overdueCount", { n: overdue }) : ""}
        </p>
        {tcmrMissing.length > 0 && (
          <div className="mt-3 rounded-m3-md bg-surface-container-high p-3">
            <p className="body-medium">
              {t("today.tcmrMissing", {
                n: tcmrMissing.length,
                list:
                  tcmrMissing.slice(0, 3).join(", ") +
                  (tcmrMissing.length > 3
                    ? ` ${t("today.tcmrMore", { n: tcmrMissing.length - 3 })}`
                    : ""),
              })}
            </p>
            <p className="body-small mt-1 text-on-surface-variant">{t("today.tcmrNote")}</p>
            <Link
              href="/vaccines"
              className="state-layer label-large -mx-3 mt-1 inline-flex h-10 w-fit items-center gap-1 rounded-full px-3 text-primary"
            >
              {t("today.tcmrLink")}
              <Icon name="chevronRight" size={18} />
            </Link>
          </div>
        )}
      </div>
    </Card>
  );
}
