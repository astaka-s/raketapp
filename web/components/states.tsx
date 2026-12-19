"use client";

import { useEffect, type ReactNode } from "react";
import { useI18n } from "@/i18n/client";

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="state" role="status">
      <p className="h3">{title}</p>
      <p className="muted">{body}</p>
      {action ? <div style={{ marginTop: "var(--s4)" }}>{action}</div> : null}
    </div>
  );
}

export function LoadingLine({ text }: { text: string }) {
  return (
    <p className="loading-line" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      {text}
    </p>
  );
}

/** Shared body for every route's error.tsx. */
export function RouteError({ error, retry }: { error: unknown; retry: () => void }) {
  const { t } = useI18n();
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="page">
      <div className="state state-error" role="alert">
        <p className="h3">{t("states.errorTitle")}</p>
        <p className="muted">{t("states.errorBody")}</p>
        <div className="btn-row" style={{ marginTop: "var(--s4)" }}>
          <button type="button" className="btn btn-secondary btn-small" onClick={retry}>
            {t("states.retry")}
          </button>
        </div>
      </div>
    </div>
  );
}
