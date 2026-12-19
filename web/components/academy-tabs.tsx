import Link from "next/link";
import type { Locale } from "@/i18n/config";

type T = (key: string, vars?: Record<string, string | number>) => string;

/** The three parts of the player's academy: overview, routine classes, one-off clinics. */
export function AcademyTabs({ current, locale, t }: { current: "overview" | "classes" | "clinics"; locale: Locale; t: T }) {
  const tabs = [
    { key: "overview", href: `/${locale}/player/academy` },
    { key: "classes", href: `/${locale}/player/academy/classes` },
    { key: "clinics", href: `/${locale}/player/academy/clinics` },
  ] as const;
  return (
    <nav className="sub-tabs" aria-label={t("playerAcademy.tabsLabel")}>
      <ul>
        {tabs.map((tab) => (
          <li key={tab.key}>
            <Link href={tab.href} aria-current={tab.key === current ? "page" : undefined}>
              {t(`playerAcademy.tab.${tab.key}`)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
