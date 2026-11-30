import type { Metadata } from "next";
import Link from "next/link";

import { BUTTON } from "../../components/button-styles";
import { Icon } from "../../components/icons";
import { leapName, periodLine } from "../../components/LeapCard";
import { LeapRuler } from "../../components/LeapRuler";
import { Card, NoChild, NoDatabase } from "../../components/ui";
import { getCurrentChild } from "../../lib/child";
import { getDb } from "../../lib/db";
import { formatDate, todayInVietnam } from "../../lib/format";
import type { MessageKey } from "../../lib/i18n/messages";
import { getI18n } from "../../lib/i18n/server";
import { leapSchedule, weeksSinceDue } from "../../lib/leap-weeks";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("leaps.title") };
}
export const dynamic = "force-dynamic";

interface Props {
  readonly searchParams: Promise<{ child?: string | string[] }>;
}

/**
 * The ten leap weeks of the selected child, counted from the due date: past ones quiet, the
 * one going on highlighted, the rest with their dates. A reference, not an assessment.
 */
export default async function LeapsPage({ searchParams }: Props) {
  const params = await searchParams;
  const { t, locale } = await getI18n();
  const db = await getDb();
  if (!db) return <NoDatabase />;
  const { child } = await getCurrentChild(db, params.child);
  if (!child) return <NoChild />;
  const today = todayInVietnam();

  return (
    <div className="space-y-6 pt-2">
      <header>
        <p className="label-large text-on-surface-variant">{t("leaps.reference")}</p>
        <h1 className="headline-medium">{t("leaps.heading", { name: child.name })}</h1>
        {child.dueDate && (
          <p className="body-medium mt-1 text-on-surface-variant">
            {weeksSinceDue(child.dueDate, today) < 0
              ? t("leaps.beforeDue", { date: formatDate(child.dueDate, locale) })
              : t("leaps.counted", {
                  date: formatDate(child.dueDate, locale),
                  week: weeksSinceDue(child.dueDate, today),
                })}
          </p>
        )}
      </header>

      {child.dueDate ? (
        // Two columns on wide screens: the ruler (sticky) beside the list, as on the child's page.
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
          <div className="space-y-3 lg:sticky lg:top-4">
            <LeapRuler dueDate={child.dueDate} today={today} t={t} />
            <p className="body-small text-on-surface-variant">{t("leaps.disclaimer")}</p>
          </div>
          <Card tone="outlined" className="p-0">
            <ol aria-label={t("leaps.title")} className="divide-y divide-outline-variant">
              {leapSchedule(child.dueDate, today).map((leap) => {
                const now = leap.status === "now";
                const past = leap.status === "past";
                return (
                  <li
                    key={leap.n}
                    aria-current={now ? "step" : undefined}
                    className={`grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-3 gap-y-1 px-4 py-3 sm:grid-cols-[2.5rem_minmax(0,1fr)_auto] ${now ? "bg-primary-container text-on-primary-container" : ""}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`title-small row-span-2 flex size-9 items-center justify-center rounded-full ${now ? "bg-primary text-on-primary" : past ? "bg-surface-container-high text-on-surface-variant" : "bg-secondary-container text-on-secondary-container"}`}
                    >
                      {past ? <Icon name="check" size={18} /> : leap.n}
                    </span>
                    <p className={past ? "title-small text-on-surface-variant" : "title-small"}>
                      {leap.n} · {leapName(leap.n, t)}
                      {now && (
                        <span className="label-medium ml-2 inline-flex h-6 items-center rounded-m3-sm bg-surface px-2 align-middle text-on-surface">
                          {t("leaps.going")}
                        </span>
                      )}
                    </p>
                    <p
                      className={`body-small tabular-nums sm:row-span-2 sm:self-center sm:text-right ${now ? "" : "text-on-surface-variant"}`}
                    >
                      {t("leaps.week", { week: leap.week })}
                    </p>
                    <div
                      className={`body-small col-start-2 space-y-1 ${now ? "" : "text-on-surface-variant"}`}
                    >
                      <p>
                        {t(`leaps.about.${String(leap.n)}` as MessageKey)}
                        {/* What parents may notice, as on Today, while it is going on. */}
                        {now && <> {t("leaps.signs")}</>}
                      </p>
                      <p className="tabular-nums">
                        {now
                          ? periodLine(leap, today, t, locale)
                          : t("leaps.window", {
                              start: formatDate(leap.start, locale),
                              end: formatDate(leap.end, locale),
                            })}
                      </p>
                      {/* A tip helps with what is going on or coming; a past leap needs none. */}
                      {!past && (
                        <p>
                          <strong className="font-medium">{t("leaps.tipLabel")}</strong>{" "}
                          {t(`leaps.tip.${String(leap.n)}` as MessageKey)}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </Card>
        </div>
      ) : (
        <Card tone="outlined" className="space-y-3 p-5">
          <p className="body-medium">{t("leaps.noDueDate", { name: child.name })}</p>
          <Link href={`/child/edit?child=${child.id}`} className={`${BUTTON.tonal} editor-only`}>
            <Icon name="edit" size={18} />
            {t("leaps.addDueDate")}
          </Link>
        </Card>
      )}

      {!child.dueDate && (
        <p className="body-small text-on-surface-variant">{t("leaps.disclaimer")}</p>
      )}
    </div>
  );
}
