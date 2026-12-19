"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/client";
import {
  addMinutes,
  atLocal,
  clinicReservation,
  courtsOf,
  localParts,
  nextDays,
  OWNED_VENUE_IDS,
  overlaps,
  reservationsFor,
  venueById,
  type Reservation,
  type ReservationKind,
} from "@/lib/data";
import { formatDay, formatTime, formatTzName } from "@/lib/format";
import { useCreatedClinics } from "@/lib/store";
import { Dialog } from "./dialog";

const KINDS: ReservationKind[] = ["booking", "lesson", "program", "competition", "block"];

/** VN-2: every court on one calendar; block slots and take walk-ins. VN-9: switch venues. */
export function VenueCalendar() {
  const { t, locale } = useI18n();
  const days = nextDays(7);
  const [venueId, setVenueId] = useState(OWNED_VENUE_IDS[0]);
  const [date, setDate] = useState(days[0]);
  const [added, setAdded] = useState<Reservation[]>([]);
  const [draft, setDraft] = useState<{ courtId: string; start: string } | null>(null);
  const [detail, setDetail] = useState<Reservation | null>(null);

  const venue = venueById(venueId)!;
  const courts = courtsOf(venueId);
  const createdClinics = useCreatedClinics();
  const dayStart = atLocal(date, 0, venue.utcOffsetHours);
  const dayEnd = atLocal(date, 24, venue.utcOffsetHours);
  const all = [
    ...reservationsFor(venueId, date),
    ...createdClinics
      .filter((c) => c.venueId === venueId)
      .map(clinicReservation)
      .filter((r) => overlaps(r.start, r.end, dayStart, dayEnd)),
    ...added.filter((r) => courts.some((c) => c.id === r.courtId) && overlaps(r.start, r.end, dayStart, dayEnd)),
  ];
  const rows = (venue.closeHour - venue.openHour) * 2;
  const rowOf = (iso: string) => Math.round((localParts(iso, venue.utcOffsetHours).hour - venue.openHour) * 2) + 2;

  const halfHours = Array.from({ length: rows }, (_, i) => venue.openHour + i / 2);
  const free = (courtId: string, start: string) =>
    !all.some((r) => r.courtId === courtId && overlaps(r.start, r.end, start, addMinutes(start, 30)));

  const label = (r: Reservation) =>
    r.kind === "booking" ? (r.label ?? t("calendar.online")) : (r.label ?? t(`calendar.kind.${r.kind}`));

  return (
    <div className="stack-lg">
      <div className="row" style={{ gap: "var(--s5)", alignItems: "flex-end" }}>
        <div className="field">
          <label htmlFor="venue-pick">{t("calendar.venue")}</label>
          <select
            id="venue-pick"
            className="select"
            value={venueId}
            onChange={(e) => {
              setVenueId(e.target.value);
            }}
          >
            {OWNED_VENUE_IDS.map((id) => (
              <option key={id} value={id}>
                {venueById(id)?.name}, {venueById(id)?.area}
              </option>
            ))}
          </select>
        </div>
        <div className="chips" role="group" aria-label={t("book.date")}>
          {days.map((d) => (
            <button key={d} type="button" className="chip chip-day" aria-pressed={d === date} onClick={() => setDate(d)}>
              {formatDay(`${d}T05:00:00Z`, venue.timezone, locale)}
            </button>
          ))}
        </div>
      </div>

      <div className="legend" aria-label={t("calendar.legend")}>
        {KINDS.map((k) => (
          <span key={k}>
            <i className="cal-res" data-kind={k} style={{ margin: 0, padding: 0 }} aria-hidden="true" />
            {t(`calendar.kind.${k}`)}
          </span>
        ))}
        <span className="muted">{t("calendar.timesIn", { tz: formatTzName(venue.timezone, locale) })}</span>
      </div>

      <div className="table-wrap" tabIndex={0} role="region" aria-label={t("calendar.gridLabel")}>
        <div
          className="cal"
          style={{
            gridTemplateColumns: `64px repeat(${courts.length}, minmax(150px, 1fr))`,
            gridTemplateRows: `auto repeat(${rows}, 28px)`,
          }}
        >
          <div className="cal-head" style={{ gridColumn: 1, gridRow: 1 }} />
          {courts.map((c, i) => (
            <div key={c.id} className="cal-head" style={{ gridColumn: i + 2, gridRow: 1 }}>
              {t("common.court")} {c.name}{" "}
              <span className="muted small" style={{ textTransform: "none" }}>
                {t(`courtTypes.${c.type}`)}
              </span>
            </div>
          ))}
          {halfHours.map((h, i) =>
            Number.isInteger(h) ? (
              <div key={h} className="cal-hour" style={{ gridColumn: 1, gridRow: `${i + 2} / span 2` }}>
                {String(h).padStart(2, "0")}.00
              </div>
            ) : null,
          )}
          {courts.map((c, ci) =>
            halfHours.map((h, i) => {
              const start = atLocal(date, Math.floor(h), venue.utcOffsetHours, h % 1 ? 30 : 0);
              if (!free(c.id, start)) return null;
              return (
                <button
                  key={`${c.id}-${h}`}
                  type="button"
                  className="cal-cell"
                  style={{ gridColumn: ci + 2, gridRow: i + 2 }}
                  aria-label={t("calendar.freeCell", {
                    court: c.name,
                    time: formatTime(start, venue.timezone, locale),
                  })}
                  onClick={() => setDraft({ courtId: c.id, start })}
                >
                  <span aria-hidden="true">+</span>
                </button>
              );
            }),
          )}
          {all.map((r) => {
            const ci = courts.findIndex((c) => c.id === r.courtId);
            const from = Math.max(rowOf(r.start), 2);
            const to = Math.min(rowOf(r.end), rows + 2);
            if (ci < 0 || to <= from) return null;
            return (
              <button
                key={r.id}
                type="button"
                className="cal-res"
                data-kind={r.kind}
                style={{ gridColumn: ci + 2, gridRow: `${from} / ${to}`, textAlign: "left", font: "inherit", fontSize: "0.85rem" }}
                onClick={() => setDetail(r)}
              >
                <strong>{t(`calendar.kind.${r.kind}`)}</strong>
                {formatTime(r.start, venue.timezone, locale)}–{formatTime(r.end, venue.timezone, locale)} · {label(r)}
              </button>
            );
          })}
        </div>
      </div>

      <Dialog open={draft !== null} onClose={() => setDraft(null)} title={t("calendar.newTitle")}>
        {draft ? (
          <NewReservation
            key={`${draft.courtId}-${draft.start}`}
            courtName={courts.find((c) => c.id === draft.courtId)?.name ?? ""}
            start={draft.start}
            timeZone={venue.timezone}
            isFree={(end) => !all.some((r) => r.courtId === draft.courtId && overlaps(r.start, r.end, draft.start, end))}
            onSave={(kind, end, name) => {
              setAdded((cur) => [
                ...cur,
                { id: `new-${cur.length}-${draft.start}`, courtId: draft.courtId, start: draft.start, end, kind, label: name || undefined },
              ]);
              setDraft(null);
            }}
          />
        ) : null}
      </Dialog>

      <Dialog open={detail !== null} onClose={() => setDetail(null)} title={detail ? t(`calendar.kind.${detail.kind}`) : ""}>
        {detail ? (
          <div className="stack">
            <dl className="kv">
              <dt>{t("common.court")}</dt>
              <dd>{courts.find((c) => c.id === detail.courtId)?.name}</dd>
              <dt>{t("book.when")}</dt>
              <dd>
                {formatTime(detail.start, venue.timezone, locale)}–{formatTime(detail.end, venue.timezone, locale)}
              </dd>
              <dt>{t("calendar.who")}</dt>
              <dd>{label(detail)}</dd>
            </dl>
            {added.some((a) => a.id === detail.id) ? (
              <button
                type="button"
                className="btn btn-danger btn-small"
                onClick={() => {
                  setAdded((cur) => cur.filter((a) => a.id !== detail.id));
                  setDetail(null);
                }}
              >
                {detail.kind === "block" ? t("calendar.unblock") : t("calendar.cancelWalkIn")}
              </button>
            ) : (
              <p className="hint">{t("calendar.readOnly")}</p>
            )}
          </div>
        ) : null}
      </Dialog>
    </div>
  );
}

function NewReservation({
  courtName,
  start,
  timeZone,
  isFree,
  onSave,
}: {
  courtName: string;
  start: string;
  timeZone: string;
  isFree: (end: string) => boolean;
  onSave: (kind: "booking" | "block", end: string, name: string) => void;
}) {
  const { t, locale } = useI18n();
  const [kind, setKind] = useState<"booking" | "block">("booking");
  const [minutes, setMinutes] = useState(60);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const end = addMinutes(start, minutes);

  return (
    <form
      className="stack"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!isFree(end)) {
          setError(t("calendar.overlap"));
          return;
        }
        if (kind === "booking" && !name.trim()) {
          setError(t("calendar.nameNeeded"));
          return;
        }
        onSave(kind, end, kind === "booking" ? name.trim() : "");
      }}
    >
      <p>
        {t("common.court")} {courtName} · {formatTime(start, timeZone, locale)}–{formatTime(end, timeZone, locale)}
      </p>
      <fieldset className="stack-sm">
        <legend>{t("calendar.what")}</legend>
        <div className="chips">
          {(["booking", "block"] as const).map((k) => (
            <label key={k} className="chip">
              <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} />
              {k === "booking" ? t("calendar.walkIn") : t("calendar.block")}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="field">
        <label htmlFor="res-minutes">{t("book.duration")}</label>
        <select id="res-minutes" className="select" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
          {[30, 60, 90, 120].map((m) => (
            <option key={m} value={m}>
              {t("common.minutes", { n: m })}
            </option>
          ))}
        </select>
      </div>
      {kind === "booking" ? (
        <div className="field">
          <label htmlFor="res-name">{t("calendar.customerName")}</label>
          <input id="res-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={t("calendar.namePlaceholder")} />
        </div>
      ) : null}
      {error ? (
        <p className="error-text" role="alert">
          {error}
        </p>
      ) : null}
      <button type="submit" className="btn btn-primary">
        {kind === "booking" ? t("calendar.saveWalkIn") : t("calendar.saveBlock")}
      </button>
    </form>
  );
}
