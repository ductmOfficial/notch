"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import type { MessageKey } from "../lib/i18n/messages";
import { useI18n } from "../lib/i18n/client";
import { Icon, type IconName } from "./icons";

const LINKS: { href: string; label: MessageKey; icon: IconName }[] = [
  { href: "/", label: "nav.today", icon: "today" },
  { href: "/growth", label: "nav.growth", icon: "growth" },
  { href: "/vaccines", label: "nav.vaccines", icon: "vaccines" },
  { href: "/health", label: "nav.health", icon: "health" },
  { href: "/settings", label: "nav.settings", icon: "settings" },
];

const isActive = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

/**
 * Primary destinations as an M3 navigation rail (wide screens) or navigation bar (phones):
 * icon in a pill indicator, label below, a heavier icon for the current page.
 */
export function NavLinks({ variant }: { variant: "rail" | "bar" }) {
  const pathname = usePathname();
  const { t } = useI18n();
  return (
    <ul className={variant === "rail" ? "flex flex-col gap-3" : "grid grid-cols-5"}>
      {LINKS.map((link) => {
        const active = isActive(pathname, link.href);
        return (
          <li key={link.href}>
            <Link
              href={link.href}
              aria-current={active ? "page" : undefined}
              className={`group flex flex-col items-center gap-1 py-1 text-center label-medium text-on-surface-variant aria-[current=page]:text-on-surface ${variant === "bar" ? "tracking-normal" : ""}`}
            >
              <span
                className={`state-layer flex h-8 items-center justify-center rounded-full group-aria-[current=page]:bg-secondary-container group-aria-[current=page]:text-on-secondary-container ${
                  variant === "rail" ? "w-14" : "w-16"
                }`}
              >
                <Icon name={link.icon} strong={active} />
              </span>
              {t(link.label)}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
