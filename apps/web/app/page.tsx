import {
  listAppointments,
  listHealthEntries,
  listMeasurements,
  listMilestones,
  listTemperatures,
  listVaccinations,
} from "@notch/db";
import { DISEASES } from "@notch/vaccines";
import type { Metadata } from "next";
import Link from "next/link";

import { FollowUpCard } from "../components/FollowUpCard";
import { LeapCard } from "../components/LeapCard";
import { BUTTON } from "../components/button-styles";
import type { CardMotifProps } from "../components/Motifs";
import { Icon } from "../components/icons";
import { GrowthCard } from "../components/today/GrowthCard";
import { MeasureReminder } from "../components/today/MeasureReminder";
import { MemoriesCard } from "../components/today/MemoriesCard";
import { NextDaysStrip } from "../components/today/NextDaysStrip";
import { NextDoseCard } from "../components/today/NextDoseCard";
import { QuickActions } from "../components/today/QuickActions";
import { VaccinationCard } from "../components/today/VaccinationCard";
import { Badge, Card, NoChild, NoDatabase } from "../components/ui";
import { getCurrentChild } from "../lib/child";
import { getDb } from "../lib/db";
import { getI18n } from "../lib/i18n/server";
import { formatAge, formatDate, todayInVietnam } from "../lib/format";
import { readGrowth } from "../lib/growth-assessment";
import { chartPoints } from "../lib/growth-chart";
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
import {
  comingLeap,
  currentLeap,
  leapSchedule,
  RULER_WEEKS,
  weeksSinceDue,
} from "../lib/leap-weeks";
import {
  measureEvery,
  measureReminder,
  memories,
  missingTcmr,
  upcomingEvents,
} from "../lib/today-view";
import { vaccineFollowUp } from "../lib/vaccine-follow-up";
import { buildVaccinationView } from "../lib/vaccines-view";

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

  const [measurements, doses, appointments, healthEntries, temperatures, milestones] =
    await Promise.all([
      listMeasurements(db, child.id),
      listVaccinations(db, child.id),
      listAppointments(db, child.id),
      listHealthEntries(db, child.id),
      listTemperatures(db, child.id),
      listMilestones(db, child.id),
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
  const later = view.open.filter((a) => a !== next);
  const overdue = view.open.filter((a) => a.status === "overdue").length;
  const growth = (["weight", "length"] as const).flatMap((indicator) => {
    const points = chartPoints(indicator, child.sex, child.birthDate, measurements);
    return points.length > 0
      ? [
          {
            indicator,
            points,
            reading: readGrowth(indicator, child.sex, child.birthDate, points, locale),
          },
        ]
      : [];
  });
  const events = upcomingEvents({
    today,
    birthDate: child.birthDate,
    appointments: view.open,
    leaps: child.dueDate ? leapSchedule(child.dueDate, today) : [],
  });
  const week = child.dueDate ? weeksSinceDue(child.dueDate, today) : undefined;
  const showWeek = week !== undefined && week >= 0 && week <= RULER_WEEKS;
  const initial = child.name.trim().charAt(0).toUpperCase();
  const memory = memories(milestones, today);
  const sinceMeasured = measureReminder(
    measurements.map((m) => m.measuredOn),
    child.birthDate,
    today,
  );
  const tcmrAge = (months: number) =>
    months === 0
      ? t("tcmr.atBirth")
      : months < 24
        ? t("tcmr.months", { n: months })
        : t("tcmr.years", { n: months / 12 });
  const tcmrMissing = missingTcmr(
    new Map(view.covered.map((row) => [row.code, row.doses.length])),
    child.birthDate,
    today,
  ).map(
    (d) =>
      `${DISEASES.find((x) => x.code === d.disease)?.name[locale] ?? d.disease} · ${t("common.dose", { n: d.doseNo })} (${tcmrAge(d.ageMonths)})`,
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4 pt-2">
        <div className="flex min-w-0 basis-full items-center gap-4 sm:basis-auto sm:flex-1">
          <span
            aria-hidden="true"
            className="headline-small flex size-14 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary"
          >
            {initial}
          </span>
          <div className="min-w-0 flex-1">
            <p className="body-medium text-on-surface-variant">
              {t("today.date", { date: formatDate(today, locale) })}
              {showWeek && ` · ${t("today.week", { n: week })}`}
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
        </div>
        <a className={BUTTON.tonal} href={`/report.pdf?child=${child.id}`} download>
          <Icon name="download" size={18} />
          {t("report.export")}
        </a>
      </header>

      <QuickActions childId={child.id} t={t} />

      {/* Wide screens: what needs doing and the numbers in the main column; what is only
          glanced at beside it. Narrower screens flatten both columns into one grid (contents),
          with the follow-up, a leap going on and the next appointment first. */}
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-start">
        <div className="contents lg:grid lg:grid-cols-2 lg:content-start lg:gap-3">
          {followUp && (
            <FollowUpCard
              followUp={followUp}
              child={child}
              t={t}
              locale={locale}
              className="order-first md:col-span-2 lg:order-none"
            />
          )}

          {sinceMeasured !== undefined && (
            <MeasureReminder
              days={sinceMeasured}
              young={measureEvery(child.birthDate, today) === 30}
              childId={child.id}
              t={t}
              className="md:col-span-2"
            />
          )}
          {growth.length > 0 ? (
            growth.map(({ indicator, points, reading }) => (
              <GrowthCard
                key={indicator}
                indicator={indicator}
                points={points}
                reading={reading}
                motif={TODAY_MOTIFS[indicator]}
                childId={child.id}
                t={t}
                locale={locale}
                className={growth.length === 1 ? "md:col-span-2" : ""}
              />
            ))
          ) : (
            <Card
              motif={{ kind: "heart", place: "topRight", tilt: 15 }}
              tone="outlined"
              className="flex flex-col gap-2 p-5 md:col-span-2"
            >
              <h2 className="title-small text-on-surface-variant">{t("today.noMeasurements")}</h2>
              <p className="body-medium">{t("today.noMeasurementsHint")}</p>
            </Card>
          )}
          <NextDaysStrip
            events={events}
            childName={child.name}
            birthDate={child.birthDate}
            t={t}
            locale={locale}
            className="md:col-span-2"
          />
          <VaccinationCard
            given={view.history.length}
            planned={view.open.length + view.undated.length}
            open={view.open.length}
            overdue={overdue}
            diseases={view.covered.length}
            tcmrMissing={tcmrMissing}
            t={t}
            className="md:col-span-2"
          />
          {(health.ongoing.length > 0 || recentReading) && (
            <Card tone="low" className="flex flex-col gap-3 p-5 md:col-span-2">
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
        </div>

        <div className="contents lg:grid lg:grid-cols-1 lg:content-start lg:gap-3">
          {leap && (
            <LeapCard
              leap={leap}
              childName={child.name}
              childId={child.id}
              today={today}
              t={t}
              locale={locale}
              className="order-first md:col-span-2 lg:order-none lg:col-span-1"
            />
          )}
          <NextDoseCard
            next={next}
            later={later}
            t={t}
            locale={locale}
            className="order-first md:col-span-2 lg:order-none lg:col-span-1"
          />
          {memory && (
            <MemoriesCard
              memories={memory}
              childId={child.id}
              childName={child.name}
              t={t}
              locale={locale}
              className="md:col-span-2 lg:col-span-1"
            />
          )}

          {/* Just for fun, apart from the health cards: a thin row at the end, never in the PDF. */}
          <Card
            motif={{ kind: "petals", place: "right", tilt: 8 }}
            tone="outlined"
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3 md:col-span-2 lg:col-span-1"
          >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="label-large inline-flex h-7 items-center rounded-m3-sm bg-tertiary-container px-3 text-on-tertiary-container">
                {t("today.funLabel")}
              </span>
              <span className="body-small text-on-surface-variant">
                {t("today.numerologyHint")}
              </span>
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
    </div>
  );
}
