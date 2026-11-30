import Link from "next/link";

import type { MessageKey, Translate } from "../../lib/i18n/messages";
import { Icon, type IconName } from "../icons";

const ACTIONS: { path: string; label: MessageKey; icon: IconName }[] = [
  { path: "/growth/new", label: "today.addMeasurement", icon: "scale" },
  { path: "/vaccines/record", label: "today.addDose", icon: "vaccines" },
  { path: "/health/temperature/new", label: "today.addTemperature", icon: "thermostat" },
  { path: "/child/milestones/new", label: "today.addMilestone", icon: "event" },
];

/** The four things parents record most, one tap from Today. Hidden from viewers. */
export function QuickActions({ childId, t }: { childId: string; t: Translate }) {
  return (
    <nav aria-label={t("today.quickActions")} className="editor-only">
      <ul className="flex flex-wrap gap-2">
        {ACTIONS.map((a) => (
          <li key={a.path}>
            <Link
              href={`${a.path}?child=${childId}`}
              className="state-layer label-large inline-flex h-8 items-center gap-2 rounded-m3-sm border border-outline-variant px-3 text-on-surface-variant"
            >
              <Icon name={a.icon} size={18} />
              {t(a.label)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
