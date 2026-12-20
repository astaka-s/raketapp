"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Fragment, useState, useSyncExternalStore } from "react";
import { useI18n } from "@/i18n/client";
import { Dialog } from "./dialog";
import { Icon, type IconName } from "./icons";

export type Role = "player" | "coach" | "academy" | "venue";
const ROLES: Role[] = ["player", "coach", "academy", "venue"];

interface NavItem {
  key: string;
  path: string;
  icon: IconName;
}

const NAV: Record<Role, NavItem[]> = {
  player: [
    { key: "home", path: "", icon: "home" },
    { key: "book", path: "/book", icon: "court" },
    { key: "match", path: "/match", icon: "players" },
    { key: "academy", path: "/academy", icon: "academy" },
    { key: "progress", path: "/progress", icon: "progress" },
    { key: "competitions", path: "/competitions", icon: "trophy" },
    { key: "people", path: "/people", icon: "user" },
    { key: "schedule", path: "/schedule", icon: "calendar" },
    { key: "account", path: "/account", icon: "user" },

  ],
  coach: [
    { key: "today", path: "", icon: "calendar" },
    { key: "clinics", path: "/clinics", icon: "players" },
    { key: "classes", path: "/classes", icon: "class" },
    { key: "availability", path: "/availability", icon: "clock" },
    { key: "competitions", path: "/competitions", icon: "trophy" },
    { key: "host", path: "/host", icon: "players" },
    { key: "earnings", path: "/earnings", icon: "money" },
  ],
  academy: [
    { key: "programs", path: "", icon: "academy" },
    { key: "scheduling", path: "/scheduling", icon: "calendar" },
    { key: "host", path: "/host", icon: "players" },
    { key: "newProgram", path: "/programs/new", icon: "progress" },
  ],
  venue: [
    { key: "calendar", path: "", icon: "calendar" },
    { key: "venues", path: "/venues", icon: "court" },
    { key: "host", path: "/host", icon: "players" },
    { key: "roster", path: "/coaches", icon: "whistle" },
    { key: "payouts", path: "/payouts", icon: "money" },
    { key: "photos", path: "/photos", icon: "image" },
    { key: "paymentRules", path: "/settings", icon: "rules" },
  ],
};

function useRole(): { role: Role; rest: string } {
  const pathname = usePathname();
  const parts = pathname.split("/");
  const role = (ROLES as string[]).includes(parts[2]) ? (parts[2] as Role) : "player";
  return { role, rest: parts.slice(3).join("/") };
}

function isCurrent(pathname: string, href: string, isRoot: boolean): boolean {
  if (isRoot) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Theme lives on <html data-theme>, set before paint by the inline script in the layout. */
function subscribeTheme(listener: () => void) {
  const observer = new MutationObserver(listener);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}
function useTheme(): "light" | "dark" {
  return useSyncExternalStore(
    subscribeTheme,
    () => (document.documentElement.dataset.theme === "dark" ? "dark" : "light"),
    () => "light",
  );
}

function ThemeToggle() {
  const { t } = useI18n();
  const theme = useTheme();
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      className="header-btn"
      aria-pressed={theme === "dark"}
      onClick={() => {
        document.documentElement.dataset.theme = next;
        try {
          window.localStorage.setItem("ra-theme", next);
        } catch {
          // Private mode: the choice lasts for this page only.
        }
      }}
    >
      <Icon name={theme === "dark" ? "moon" : "sun"} />
      <span className="sr-only">{t("shell.darkMode")}</span>
    </button>
  );
}

export function AppHeader() {
  const { t, locale } = useI18n();
  const { role, rest } = useRole();
  const router = useRouter();
  const otherLocale = locale === "id" ? "en" : "id";
  const otherHref = `/${otherLocale}/${role}${rest ? `/${rest}` : ""}`;

  return (
    <header className="app-header">
      <div className="app-header-inner">
        <Link href={`/${locale}/${role}`} className="wordmark" aria-label={t("shell.homeLink")}>
          RaketAcademy
        </Link>
        <div className="header-controls">
          <label htmlFor="role-select">{t("shell.role")}</label>
          <select
            id="role-select"
            className="header-select"
            value={role}
            onChange={(e) => router.push(`/${locale}/${e.target.value}`)}
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {t(`roles.${r}`)}
              </option>
            ))}
          </select>
          <Link href={otherHref} className="header-btn" hrefLang={otherLocale}>
            {otherLocale.toUpperCase()}
            <span className="sr-only">{t("shell.switchLanguage")}</span>
          </Link>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

export function RoleNav() {
  const { t, locale } = useI18n();
  const { role } = useRole();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const items = NAV[role];
  const base = `/${locale}/${role}`;
  const primary = items.length > 5 ? items.slice(0, 4) : items;
  const overflow = items.length > 5;

  const link = (item: NavItem, withIcon: boolean, onClick?: () => void) => {
    const href = `${base}${item.path}`;
    const current = isCurrent(pathname, href, item.path === "");
    return (
      <Link href={href} aria-current={current ? "page" : undefined} onClick={onClick}>
        {withIcon ? <Icon name={item.icon} /> : null}
        {t(`nav.${role}.${item.key}`)}
      </Link>
    );
  };

  return (
    <>
      <nav className="tabs-nav" aria-label={t("shell.mainNav")}>
        <ul>
          {items.map((item) => (
            <li key={item.key}>{link(item, false)}</li>
          ))}
        </ul>
      </nav>
      <nav
        className="bottom-nav"
        aria-label={t("shell.mainNav")}
        style={{ gridTemplateColumns: `repeat(${primary.length + (overflow ? 1 : 0)}, 1fr)` }}
      >
        {primary.map((item) => (
          <Fragment key={item.key}>{link(item, true)}</Fragment>
        ))}
        {overflow ? (
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-haspopup="dialog"
            data-current={items.slice(4).some((i) => isCurrent(pathname, `${base}${i.path}`, false))}
          >
            <Icon name="more" />
            {t("shell.more")}
          </button>
        ) : null}
      </nav>
      <Dialog open={menuOpen} onClose={() => setMenuOpen(false)} title={t("shell.more")}>
        <ul className="list">
          {items.slice(4).map((item) => (
            <li key={item.key} className="h3">
              {link(item, false, () => setMenuOpen(false))}
            </li>
          ))}
        </ul>
      </Dialog>
    </>
  );
}
