"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { KeyboardEvent, ReactNode } from "react";
import { useI18n } from "@/i18n/client";

const TABS = ["mabar", "sparring"] as const;
type Tab = (typeof TABS)[number];

/**
 * Mabar and Sparring as two tabs. The open tab lives in the URL (?tab=sparring), so links
 * from the Start wizard, the feed and the back button land on the right one. Both panels
 * stay mounted, so a half-filled form survives switching tabs.
 */
export function MatchTabs({ mabar, sparring }: { mabar: ReactNode; sparring: ReactNode }) {
  const { t } = useI18n();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const current: Tab = params.get("tab") === "sparring" || params.get("start") === "sparring" ? "sparring" : "mabar";

  const open = (tab: Tab, focus = false) => {
    router.replace(`${pathname}?tab=${tab}`, { scroll: false });
    if (focus) document.getElementById(`tab-${tab}`)?.focus();
  };
  // Arrow keys move between tabs, as screen-reader users expect from a tab list.
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    open(current === "mabar" ? "sparring" : "mabar", true);
  };

  return (
    <div className="stack-lg">
      <div className="match-tabs" role="tablist" aria-label={t("match.tabsLabel")} onKeyDown={onKeyDown}>
        {TABS.map((tab) => (
          <button
            key={tab}
            id={`tab-${tab}`}
            type="button"
            role="tab"
            aria-selected={current === tab}
            aria-controls={`panel-${tab}`}
            tabIndex={current === tab ? 0 : -1}
            onClick={() => open(tab)}
          >
            <span className="match-tab-title">{t(`match.tab.${tab}.title`)}</span>
            <span className="match-tab-sub">{t(`match.tab.${tab}.sub`)}</span>
          </button>
        ))}
      </div>
      <div id="panel-mabar" role="tabpanel" aria-labelledby="tab-mabar" hidden={current !== "mabar"} className="stack-xl">
        {mabar}
      </div>
      <div id="panel-sparring" role="tabpanel" aria-labelledby="tab-sparring" hidden={current !== "sparring"} className="stack-xl">
        {sparring}
      </div>
    </div>
  );
}
