import { formatAge, formatDate } from "../../lib/format";
import type { Locale, Translate } from "../../lib/i18n/messages";
import { stripRows, TODAY_WINDOW_DAYS, type TodayEvent } from "../../lib/today-view";
import { productName } from "../../lib/vaccines-view";
import { leapName } from "../LeapCard";
import { Icon, type IconName } from "../icons";
import { Card } from "../ui";

// Leaps in the fussy color of the ruler on the leaps page; doses apart from them.
const MARK: Record<TodayEvent["kind"], string> = {
  dose: "bg-tertiary-container text-on-tertiary-container",
  leapStart: "bg-primary text-on-primary",
  leapEnd: "bg-primary text-on-primary",
  birthday: "bg-secondary-container text-on-secondary-container",
};

const ICON: Record<TodayEvent["kind"], IconName> = {
  dose: "vaccines",
  leapStart: "fussy",
  leapEnd: "calm",
  birthday: "event",
};

const ROW_PX = 26;
const MARK_PX = 22;

function eventText(
  event: TodayEvent,
  childName: string,
  birthDate: string,
  t: Translate,
  locale: Locale,
) {
  switch (event.kind) {
    case "dose":
      return `${productName(event.productCode)} · ${t("common.dose", { n: event.doseNo })}`;
    case "leapStart":
      return `${t("today.leapStart", { n: event.leap })} · ${leapName(event.leap, t)}`;
    case "leapEnd":
      return `${t("today.leapEnd", { n: event.leap })} · ${leapName(event.leap, t)}`;
    case "birthday":
      return t("today.birthday", {
        name: childName,
        age: formatAge(birthDate, event.date, locale),
      });
  }
}

function whenText(days: number, t: Translate) {
  if (days === 0) return t("due.today");
  if (days === 1) return t("due.tomorrow");
  return t("due.inDays", { n: days });
}

/**
 * The next 30 days on one line: booked doses, the start or end of a leap and the next month
 * birthday. Numbered marks sit on the line, a row higher when they would cover each other;
 * the list under it says what each one is, so the line itself is only a picture.
 */
export function NextDaysStrip({
  events,
  childName,
  birthDate,
  t,
  locale,
  className = "",
}: {
  events: readonly TodayEvent[];
  childName: string;
  birthDate: string;
  t: Translate;
  locale: Locale;
  className?: string;
}) {
  const rows = stripRows(events.map((e) => e.days));
  const height = (Math.max(0, ...rows) + 1) * ROW_PX;
  return (
    <Card tone="outlined" className={`flex flex-col gap-3 p-5 ${className}`}>
      <h2 className="title-small flex items-center gap-2 text-on-surface-variant">
        <Icon name="today" size={20} />
        {t("today.next30")}
      </h2>
      {events.length === 0 ? (
        <p className="body-medium">{t("today.next30Empty")}</p>
      ) : (
        <>
          <div aria-hidden="true" className="px-3">
            <div className="relative" style={{ height }}>
              <div
                className="absolute inset-x-0 h-0.5 rounded-full bg-outline-variant"
                style={{ bottom: MARK_PX / 2 - 1 }}
              />
              {events.map((e, i) => {
                const row = rows[i] ?? 0;
                const left = `${String((e.days / TODAY_WINDOW_DAYS) * 100)}%`;
                return (
                  <div key={`${e.kind}-${e.date}-${String(i)}`}>
                    {row > 0 && (
                      <div
                        className="absolute w-px -translate-x-1/2 bg-outline"
                        style={{ left, bottom: MARK_PX / 2, height: row * ROW_PX }}
                      />
                    )}
                    <span
                      className={`label-medium absolute flex -translate-x-1/2 items-center justify-center rounded-full tabular-nums ring-2 ring-surface ${MARK[e.kind]}`}
                      style={{ left, bottom: row * ROW_PX, width: MARK_PX, height: MARK_PX }}
                    >
                      {i + 1}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="body-small mt-1 flex justify-between text-on-surface-variant">
              <span>{t("due.today")}</span>
              <span>{t("today.stripEnd")}</span>
            </div>
          </div>
          <ol className="space-y-2">
            {events.map((e, i) => (
              <li key={`${e.kind}-${e.date}-${String(i)}`} className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className={`label-medium flex size-6 shrink-0 items-center justify-center rounded-full tabular-nums ${MARK[e.kind]}`}
                >
                  {i + 1}
                </span>
                <span className="text-on-surface-variant">
                  <Icon name={ICON[e.kind]} size={18} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="body-medium block truncate">
                    {eventText(e, childName, birthDate, t, locale)}
                  </span>
                  <span className="body-small block tabular-nums text-on-surface-variant">
                    {formatDate(e.date, locale)}
                  </span>
                </span>
                <span className="label-large shrink-0 tabular-nums text-on-surface-variant">
                  {whenText(e.days, t)}
                </span>
              </li>
            ))}
          </ol>
        </>
      )}
    </Card>
  );
}
