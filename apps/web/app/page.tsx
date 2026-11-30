import {
  listAppointments,
  listHealthEntries,
  listMeasurements,
  listTemperatures,
  listVaccinations,
} from "@notch/db";
import type { Metadata } from "next";
import Link from "next/link";

import { AppointmentBadge } from "../components/AppointmentBadge";
import { FollowUpCard } from "../components/FollowUpCard";
import { LeapCard } from "../components/LeapCard";
import { GrowthReadingView } from "../components/GrowthReading";
import { BUTTON } from "../components/button-styles";
import { type CardMotifProps, MotifMark } from "../components/Motifs";
import { Icon } from "../components/icons";
import { Badge, Card, NoChild, NoDatabase } from "../components/ui";
import { getCurrentChild } from "../lib/child";
import { getDb } from "../lib/db";
import { getI18n } from "../lib/i18n/server";
import { formatAge, formatDate, formatNumber, formatZ, todayInVietnam } from "../lib/format";
import { readGrowth } from "../lib/growth-assessment";
import { chartPoints, INDICATORS } from "../lib/growth-chart";
import {
  entryPeriod,
  formatDateTime,
  formatTemperature,
  healthKindLabel,
  healthOverview,
  LEVEL_TONE,
  temperatureAdvice,
  temperatureLevel,
  temperatureLevelLabel,
  vietnamDateTime,
} from "../lib/health-view";
import { comingLeap, currentLeap } from "../lib/leap-weeks";
import { vaccineFollowUp } from "../lib/vaccine-follow-up";
import { buildVaccinationView, dueLabel, productDiseases, productName } from "../lib/vaccines-view";

const TODAY_MOTIFS: Record<"weight" | "length", CardMotifProps> = {
  weight: { kind: "bud", place: "topRight", tilt: 14 },
  length: { kind: "leaf", place: "bottomRight", tilt: -20 },
};

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.today") };
}
export const dynamic = "force-dynamic";

interface Props {
  readonly searchParams: Promise<{ child?: string | string[] }>;
}

export default async function TodayPage({ searchParams }: Props) {
  const params = await searchParams;
  const { t, locale } = await getI18n();
  const db = await getDb();
  if (!db) return <NoDatabase />;
  const { child } = await getCurrentChild(db, params.child);
  if (!child) return <NoChild />;

  const [measurements, doses, appointments, healthEntries, temperatures] = await Promise.all([
    listMeasurements(db, child.id),
    listVaccinations(db, child.id),
    listAppointments(db, child.id),
    listHealthEntries(db, child.id),
    listTemperatures(db, child.id),
  ]);
  const today = todayInVietnam();
  const health = healthOverview(healthEntries, temperatures, today);
  const followUp = vaccineFollowUp(doses, temperatures, today);
  // A reference card, only while a leap is going on or in the week before the next one.
  const leap = child.dueDate
    ? (currentLeap(child.dueDate, today) ?? comingLeap(child.dueDate, today))
    : undefined;
  // Shown only while something is going on or a reading is recent, so Today stays calm.
  const recentReading = health.recent[0];
  const recentAdvice =
    recentReading &&
    temperatureAdvice(
      recentReading.tenthsC,
      child.birthDate,
      vietnamDateTime(recentReading.measuredAt).date,
      locale,
    );
  const view = buildVaccinationView(doses, appointments, today, undefined, locale);
  const next = view.next;
  const later = view.open.filter((a) => a !== next).slice(0, 3);
  const overdue = view.open.filter((a) => a.status === "overdue").length;
  const latest = (["weight", "length"] as const).flatMap((indicator) => {
    const points = chartPoints(indicator, child.sex, child.birthDate, measurements);
    const point = points.at(-1);
    return point
      ? [
          {
            indicator,
            point,
            reading: readGrowth(indicator, child.sex, child.birthDate, points, locale),
          },
        ]
      : [];
  });
  const lastDate = measurements.at(-1)?.measuredOn;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 pt-2">
        <div>
          <p className="body-medium text-on-surface-variant">
            {t("today.date", { date: formatDate(today, locale) })}
          </p>
          <h1 className="headline-medium mt-1">
            <Link href={`/child?child=${child.id}`} className="hover:underline">
              {t("today.heading", {
                name: child.name,
                age: formatAge(child.birthDate, today, locale),
              })}
            </Link>
          </h1>
        </div>
        <a className={BUTTON.tonal} href={`/report.pdf?child=${child.id}`} download>
          <Icon name="download" size={18} />
          {t("report.export")}
        </a>
      </header>

      <div className="grid gap-3 md:grid-cols-3">
        {followUp && (
          <FollowUpCard
            followUp={followUp}
            child={child}
            t={t}
            locale={locale}
            className="md:col-span-3"
          />
        )}
        <Card
          tone={next?.status === "overdue" ? "error" : "primary"}
          className="flex flex-col gap-4 p-5 md:col-span-2 md:row-span-2"
        >
          <h2 className="title-small flex items-center gap-2">
            <Icon name="vaccines" size={20} />
            {t("today.nextAppointment")}
          </h2>
          {next ? (
            <>
              <div>
                <p className="headline-small">{productDiseases(next.productCode, locale)}</p>
                <p className="title-medium mt-1">
                  {productName(next.productCode)}
                  <span className="opacity-80"> · {t("common.dose", { n: next.doseNo })}</span>
                </p>
                <p className="body-large mt-1 tabular-nums">
                  {next.dueOn ? formatDate(next.dueOn, locale) : t("common.noDate")}
                </p>
              </div>
              <p className="display-small tabular-nums">{dueLabel(next, locale)}</p>
              {later.length > 0 && (
                <ul className="mt-auto divide-y divide-outline-variant rounded-m3-md bg-surface/60 text-on-surface">
                  {later.map((a) => (
                    <li
                      key={`${a.productCode}-${String(a.doseNo)}`}
                      className="body-medium flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <span>
                        <span className="block">{productDiseases(a.productCode, locale)}</span>
                        <span className="body-small block text-on-surface-variant">
                          {productName(a.productCode)} · {t("common.dose", { n: a.doseNo })}
                        </span>
                      </span>
                      <AppointmentBadge state={a} locale={locale} />
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <p className="body-large flex items-center gap-3">
              <MotifMark size={32} />
              {t("today.noAppointments")}
            </p>
          )}
          <Link
            href="/vaccines"
            className="state-layer label-large -mx-3 inline-flex h-10 w-fit items-center gap-1 rounded-full px-3"
          >
            {t("today.seeVaccines")}
            <Icon name="chevronRight" size={18} />
          </Link>
        </Card>

        {latest.map(({ indicator, point, reading }) => {
          const info = INDICATORS[indicator];
          return (
            <Card
              key={indicator}
              motif={TODAY_MOTIFS[indicator]}
              tone="filled"
              className="flex flex-col gap-2 p-5"
            >
              <h2 className="title-small flex items-center gap-2 text-on-surface-variant">
                <Icon name={indicator === "weight" ? "scale" : "straighten"} size={20} />
                {t(info.labelKey)}
              </h2>
              <p className="display-small tabular-nums">
                {point.estimated ? "≈" : ""}
                {formatNumber(point.value, info.digits, locale)}
                <span className="title-medium text-on-surface-variant"> {info.unit}</span>
              </p>
              {reading && <GrowthReadingView reading={reading} />}
              {point.z !== undefined && point.percentile !== undefined && (
                <p className="body-small tabular-nums text-on-surface-variant">
                  P{Math.round(point.percentile)} · z {formatZ(point.z, locale)}
                </p>
              )}
            </Card>
          );
        })}

        <Card
          motif={{ kind: "budOnLeaf", place: "right", tilt: -6 }}
          tone="outlined"
          className="flex flex-col gap-2 p-5 md:col-span-2"
        >
          <h2 className="title-small text-on-surface-variant">{t("today.vaccinations")}</h2>
          <p className="body-large">
            {t("today.vaccinationSummary", { doses: view.history.length, open: view.open.length })}
            {overdue > 0 ? t("today.overdueCount", { n: overdue }) : ""}
          </p>
        </Card>

        <Card
          motif={{ kind: "heart", place: "topRight", tilt: 15 }}
          tone="outlined"
          className="flex flex-col justify-between gap-2 p-5"
        >
          <h2 className="title-small text-on-surface-variant">{t("today.lastMeasurement")}</h2>
          <p className="body-large">
            {lastDate ? formatDate(lastDate, locale) : t("today.noMeasurements")}
          </p>
          <Link
            href="/growth"
            className="state-layer label-large -mx-3 inline-flex h-10 w-fit items-center gap-1 rounded-full px-3 text-primary"
          >
            {t("today.seeChart")}
            <Icon name="chevronRight" size={18} />
          </Link>
        </Card>

        {(health.ongoing.length > 0 || recentReading) && (
          <Card tone="low" className="flex flex-col gap-3 p-5 md:col-span-3">
            <h2 className="title-small flex items-center gap-2 text-on-surface-variant">
              <Icon name="health" size={20} />
              {t("today.health")}
            </h2>
            <div className="grid gap-4 md:grid-cols-2">
              {recentReading && (
                <div className="space-y-1">
                  <p className="flex flex-wrap items-center gap-3">
                    <span className="headline-small tabular-nums">
                      {formatTemperature(recentReading.tenthsC, locale)}
                    </span>
                    <Badge tone={LEVEL_TONE[temperatureLevel(recentReading.tenthsC)]}>
                      {temperatureLevelLabel(temperatureLevel(recentReading.tenthsC), locale)}
                    </Badge>
                  </p>
                  <p className="body-small tabular-nums text-on-surface-variant">
                    {formatDateTime(recentReading.measuredAt, locale)}
                  </p>
                  {recentAdvice && <p className="body-medium">{recentAdvice}</p>}
                </div>
              )}
              {health.ongoing.length > 0 && (
                <ul className="space-y-1">
                  {health.ongoing.slice(0, 3).map((entry) => (
                    <li key={entry.id} className="body-medium">
                      <span className="font-medium">{entry.title}</span>
                      <span className="text-on-surface-variant">
                        {" "}
                        · {healthKindLabel(entry.kind, locale)} ·{" "}
                        {entryPeriod(entry, today, locale)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <Link
              href={`/health?child=${child.id}`}
              className="state-layer label-large -mx-3 inline-flex h-10 w-fit items-center gap-1 rounded-full px-3 text-primary"
            >
              {t("today.seeHealth")}
              <Icon name="chevronRight" size={18} />
            </Link>
          </Card>
        )}

        {leap && (
          <LeapCard
            leap={leap}
            childName={child.name}
            childId={child.id}
            today={today}
            t={t}
            locale={locale}
            className="md:col-span-3"
          />
        )}

        {/* Just for fun, apart from the health cards: a thin row at the end, never in the PDF. */}
        <Card
          motif={{ kind: "petals", place: "right", tilt: 8 }}
          tone="outlined"
          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3 md:col-span-3"
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="label-large inline-flex h-7 items-center rounded-m3-sm bg-tertiary-container px-3 text-on-tertiary-container">
              {t("today.funLabel")}
            </span>
            <span className="body-small text-on-surface-variant">{t("today.numerologyHint")}</span>
          </div>
          <Link
            href="/numerology"
            className="state-layer label-large -mx-3 inline-flex h-10 w-fit items-center gap-1 rounded-full px-3 text-primary"
          >
            {t("today.numerology", { name: child.name })}
            <Icon name="chevronRight" size={18} />
          </Link>
        </Card>
      </div>
    </div>
  );
}
