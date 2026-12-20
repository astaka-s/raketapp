"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useI18n } from "@/i18n/client";

/**
 * One row of list filters. Scrolls sideways on phones instead of wrapping,
 * so the list starts right under it.
 */
export function FilterBar({ label, children, foot }: { label: string; children: ReactNode; foot?: ReactNode }) {
  return (
    <div className="filter-block">
      <div className="filter-bar" role="group" aria-label={label}>
        {children}
      </div>
      {foot ? <div className="filter-foot small muted">{foot}</div> : null}
    </div>
  );
}

/** A single-choice filter shown as "Label: value ▾". Native select, so it works with keyboard and screen readers. */
export function FilterSelect<T extends string>({
  id,
  label,
  value,
  defaultValue,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: T;
  defaultValue: T;
  options: Array<{ value: T; label: string }>;
  onChange: (v: T) => void;
}) {
  return (
    <span className="filter-select" data-set={value !== defaultValue || undefined}>
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </span>
  );
}

/** An on/off filter. */
export function FilterToggle({ pressed, onChange, children }: { pressed: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <button type="button" className="chip" aria-pressed={pressed} onClick={() => onChange(!pressed)}>
      {children}
    </button>
  );
}

/** A filter that came from a link (for example one coach), removed by going back to the plain list. */
export function FilterLinkChip({ href, label, removeLabel }: { href: string; label: string; removeLabel: string }) {
  return (
    <Link href={href} className="chip chip-remove" aria-label={removeLabel}>
      <span aria-hidden="true">{label}</span>
      <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14">
        <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    </Link>
  );
}

/** "Reset", shown only while a filter is set. */
export function FilterReset({ active, onReset }: { active: boolean; onReset: () => void }) {
  const { t } = useI18n();
  if (!active) return null;
  return (
    <button type="button" className="filter-reset" onClick={onReset}>
      {t("filters.reset")}
    </button>
  );
}

/** Single choice from a few options, drawn as one connected control. */
export function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
  full,
}: {
  label: string;
  value: T;
  options: Array<{ value: T; label: ReactNode; aria?: string }>;
  onChange: (v: T) => void;
  full?: boolean;
}) {
  return (
    <div className={`segmented${full ? " segmented-full" : ""}`} role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          aria-pressed={o.value === value}
          aria-label={o.aria}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
