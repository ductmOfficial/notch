import type { AppointmentState } from "@notch/vaccines";
import Link from "next/link";

import { formatDate } from "../../lib/format";
import type { Locale, Translate } from "../../lib/i18n/messages";
import { countdownFraction } from "../../lib/today-view";
import { dueLabel, productDiseases, productName } from "../../lib/vaccines-view";
import { Icon } from "../icons";
import { MotifMark } from "../Motifs";
import { Card } from "../ui";
import { Ring } from "./Ring";

/** The middle of the countdown ring: the days left, "Hôm nay", or the days overdue. */
function RingText({ daysUntil, t }: { daysUntil: number; t: Translate }) {
  if (daysUntil === 0) return <span className="title-medium">{t("due.today")}</span>;
  const days = Math.abs(daysUntil);
  return (
    <>
      <span className="headline-medium tabular-nums">{days}</span>
      <span className="label-medium mt-1">
        {daysUntil < 0
          ? t("today.ringOverdue")
          : t(days === 1 ? "today.ringDay" : "today.ringDays")}
      </span>
    </>
  );
}

/**
 * The next vaccine appointment, with a ring that fills over the last 30 days before it, and
 * the two after it on one line.
 */
export function NextDoseCard({
  next,
  later,
  t,
  locale,
  className = "",
}: {
  next: AppointmentState | undefined;
  later: readonly AppointmentState[];
  t: Translate;
  locale: Locale;
  className?: string;
}) {
  const then = later
    .slice(0, 2)
    .map((a) =>
      a.dueOn
        ? `${productName(a.productCode)} · ${formatDate(a.dueOn, locale)}`
        : productName(a.productCode),
    )
    .join(", ");
  return (
    <Card
      tone={next?.status === "overdue" ? "error" : "primary"}
      className={`flex flex-col gap-4 p-5 ${className}`}
    >
      <h2 className="title-small flex items-center gap-2">
        <Icon name="vaccines" size={20} />
        {t("today.nextAppointment")}
      </h2>
      {next ? (
        <div className="flex items-center gap-5">
          {next.daysUntil !== undefined && (
            <Ring
              fraction={countdownFraction(next.daysUntil)}
              size={96}
              stroke={9}
              label={dueLabel(next, locale)}
            >
              <RingText daysUntil={next.daysUntil} t={t} />
            </Ring>
          )}
          <div className="min-w-0 space-y-1">
            <p className="title-large">{productDiseases(next.productCode, locale)}</p>
            <p className="title-small">
              {productName(next.productCode)}
              <span className="opacity-80"> · {t("common.dose", { n: next.doseNo })}</span>
            </p>
            <p className="body-medium tabular-nums">
              {next.dueOn ? formatDate(next.dueOn, locale) : t("common.noDate")}
            </p>
            {then && (
              <p className="body-small pt-1 tabular-nums">{t("today.then", { list: then })}</p>
            )}
          </div>
        </div>
      ) : (
        <p className="body-large flex items-center gap-3">
          <MotifMark size={32} />
          {t("today.noAppointments")}
        </p>
      )}
      <Link
        href="/vaccines"
        className="state-layer label-large -mx-3 mt-auto inline-flex h-10 w-fit items-center gap-1 rounded-full px-3"
      >
        {t("today.seeVaccines")}
        <Icon name="chevronRight" size={18} />
      </Link>
    </Card>
  );
}
