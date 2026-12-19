"use client";

import { useMemo, useState } from "react";
import { useI18n } from "@/i18n/client";
import { coachById, courtById, venueById, venues, waitingAthletes } from "@/lib/data";
import { formatDay } from "@/lib/format";
import { proposeClasses } from "@/lib/rules";
import { weekdayName } from "./program-list";
import { EmptyState } from "./states";

/** AC-5: proposed groups by level and age, with coach and court booked together and clashes flagged. */
export function SmartScheduling() {
  const { t, locale } = useI18n();
  const [venueId, setVenueId] = useState("a");
  const [decisions, setDecisions] = useState<Record<string, "accepted" | "skipped">>({});
  const proposals = useMemo(() => proposeClasses(waitingAthletes, venueId), [venueId]);
  const venue = venueById(venueId)!;
  const open = proposals.filter((p) => !decisions[p.id]);
  const accepted = proposals.filter((p) => decisions[p.id] === "accepted");

  return (
    <div className="stack-xl">
      <div className="row-between">
        <div className="chips" role="group" aria-label={t("coach.venue")}>
          {venues.map((v) => (
            <button
              key={v.id}
              type="button"
              className="chip"
              aria-pressed={v.id === venueId}
              onClick={() => {
                setVenueId(v.id);
                setDecisions({});
              }}
            >
              {v.name}
            </button>
          ))}
        </div>
        <p className="muted small">{t("scheduling.waiting", { n: waitingAthletes.length })}</p>
      </div>

      <section className="stack" aria-labelledby="proposals-heading" aria-live="polite">
        <h2 id="proposals-heading" className="h2">
          {t("scheduling.proposals", { n: open.length })}
        </h2>
        {open.length === 0 ? (
          <EmptyState title={t("scheduling.allDecidedTitle")} body={t("scheduling.allDecidedBody")} />
        ) : (
          <ul className="list">
            {open.map((p) => (
              <li key={p.id} className="split" style={{ gap: "var(--s4)" }}>
                <div className="stack-sm">
                  <p className="label muted">
                    {t(`levels.${p.level}`)} · {t(`programs.ages.${p.ageGroup}`)} · {t("scheduling.athletes", { n: p.athletes.length })}
                  </p>
                  <p className="h3">{p.athletes.map((a) => a.name).join(", ")}</p>
                  {p.slot ? (
                    <p>
                      {t("scheduling.slot", {
                        day: weekdayName(p.slot.weekday, locale),
                        time: `${String(p.slot.startHour).padStart(2, "0")}.00`,
                        coach: coachById(p.slot.coachId)?.name ?? "",
                        court: courtById(p.slot.courtId)?.name ?? "",
                        venue: venue.name,
                      })}
                      <span className="small muted" style={{ display: "block" }}>
                        {t("scheduling.firstSession", { date: formatDay(`${p.slot.date}T05:00:00Z`, venue.timezone, locale) })}
                      </span>
                    </p>
                  ) : (
                    <p className="row">
                      <span className="tag tag-danger">{t("scheduling.clash")}</span>
                      <span>{t(`scheduling.reason.${p.clash}`)}</span>
                    </p>
                  )}
                </div>
                <div className="btn-row" style={{ alignSelf: "center" }}>
                  {p.slot ? (
                    <button
                      type="button"
                      className="btn btn-secondary btn-small"
                      onClick={() => setDecisions((d) => ({ ...d, [p.id]: "accepted" }))}
                    >
                      {t("scheduling.accept")}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    onClick={() => setDecisions((d) => ({ ...d, [p.id]: "skipped" }))}
                  >
                    {t("scheduling.skip")}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {accepted.length > 0 ? (
        <section className="stack" aria-labelledby="accepted-heading">
          <h2 id="accepted-heading" className="h2">
            {t("scheduling.acceptedTitle", { n: accepted.length })}
          </h2>
          <ul className="list">
            {accepted.map((p) => (
              <li key={p.id} className="row-between">
                <p>
                  <span className="h3">{t(`levels.${p.level}`)}</span>{" "}
                  {p.slot
                    ? `${weekdayName(p.slot.weekday, locale)} ${String(p.slot.startHour).padStart(2, "0")}.00 · ${coachById(p.slot.coachId)?.name}`
                    : null}
                </p>
                <button
                  type="button"
                  className="link-btn"
                  onClick={() =>
                    setDecisions((d) => {
                      const next = { ...d };
                      delete next[p.id];
                      return next;
                    })
                  }
                >
                  {t("scheduling.undo")}
                </button>
              </li>
            ))}
          </ul>
          <p className="hint">{t("scheduling.acceptedHint")}</p>
        </section>
      ) : null}
    </div>
  );
}
