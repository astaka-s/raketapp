"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { COACH_ME, coachById, venueById } from "@/lib/data";
import { availabilityClashes, type AvailabilityBlock } from "@/lib/rules";
import { weekdayName } from "./program-list";
import { EmptyState } from "./states";

const HOURS = Array.from({ length: 17 }, (_, i) => i + 6);
const BUFFERS = [0, 15, 30, 45, 60, 90];

/** CO-8: availability per venue, one calendar, travel buffer between venues. */
export function AvailabilityEditor() {
  const { t, locale } = useI18n();
  const coach = coachById(COACH_ME)!;
  const [blocks, setBlocks] = useState<AvailabilityBlock[]>(
    coach.availability.map((b, i) => ({ id: `b${i}`, ...b })),
  );
  const [buffer, setBuffer] = useState(coach.travelBufferMin);
  const [saved, setSaved] = useState(false);
  const [counter, setCounter] = useState(blocks.length);

  const clashes = availabilityClashes(blocks, buffer);
  const sorted = [...blocks].sort((a, b) => a.weekday - b.weekday || a.startHour - b.startHour);
  const invalid = blocks.filter((b) => b.endHour <= b.startHour).map((b) => b.id);

  const update = (id: string, patch: Partial<AvailabilityBlock>) => {
    setSaved(false);
    setBlocks((cur) => cur.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  const hh = (h: number) => `${String(h).padStart(2, "0")}.00`;

  return (
    <div className="stack-lg">
      <div className="field" style={{ maxWidth: 320 }}>
        <label htmlFor="buffer">{t("availability.buffer")}</label>
        <select
          id="buffer"
          className="select"
          value={buffer}
          onChange={(e) => {
            setSaved(false);
            setBuffer(Number(e.target.value));
          }}
        >
          {BUFFERS.map((b) => (
            <option key={b} value={b}>
              {t("common.minutes", { n: b })}
            </option>
          ))}
        </select>
        <p className="hint">{t("availability.bufferHint")}</p>
      </div>

      {sorted.length === 0 ? (
        <EmptyState title={t("availability.emptyTitle")} body={t("availability.emptyBody")} />
      ) : (
        <div className="table-wrap" tabIndex={0} role="region" aria-label={t("availability.tableLabel")}>
          <table className="table">
            <thead>
              <tr>
                <th scope="col">{t("availability.day")}</th>
                <th scope="col">{t("coach.venue")}</th>
                <th scope="col">{t("availability.from")}</th>
                <th scope="col">{t("availability.to")}</th>
                <th scope="col">{t("availability.status")}</th>
                <th scope="col">
                  <span className="sr-only">{t("coachHome.action")}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((b) => {
                const clash = clashes.has(b.id);
                const bad = invalid.includes(b.id);
                return (
                  <tr key={b.id}>
                    <td>
                      <label className="sr-only" htmlFor={`${b.id}-day`}>
                        {t("availability.day")}
                      </label>
                      <select id={`${b.id}-day`} className="select" value={b.weekday} onChange={(e) => update(b.id, { weekday: Number(e.target.value) })}>
                        {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                          <option key={d} value={d}>
                            {weekdayName(d, locale)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <label className="sr-only" htmlFor={`${b.id}-venue`}>
                        {t("coach.venue")}
                      </label>
                      <select id={`${b.id}-venue`} className="select" value={b.venueId} onChange={(e) => update(b.id, { venueId: e.target.value })}>
                        {coach.venueIds.map((v) => (
                          <option key={v} value={v}>
                            {venueById(v)?.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <label className="sr-only" htmlFor={`${b.id}-from`}>
                        {t("availability.from")}
                      </label>
                      <select id={`${b.id}-from`} className="select" value={b.startHour} onChange={(e) => update(b.id, { startHour: Number(e.target.value) })}>
                        {HOURS.map((h) => (
                          <option key={h} value={h}>
                            {hh(h)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <label className="sr-only" htmlFor={`${b.id}-to`}>
                        {t("availability.to")}
                      </label>
                      <select id={`${b.id}-to`} className="select" value={b.endHour} aria-invalid={bad || undefined} onChange={(e) => update(b.id, { endHour: Number(e.target.value) })}>
                        {HOURS.map((h) => (
                          <option key={h} value={h}>
                            {hh(h)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      {bad ? (
                        <span className="tag tag-danger">{t("availability.endBeforeStart")}</span>
                      ) : clash ? (
                        <span className="tag tag-danger">{t("availability.clash")}</span>
                      ) : (
                        <span className="tag">{t("availability.ok")}</span>
                      )}
                    </td>
                    <td className="right">
                      <button
                        type="button"
                        className="btn btn-ghost btn-small"
                        onClick={() => {
                          setSaved(false);
                          setBlocks((cur) => cur.filter((x) => x.id !== b.id));
                        }}
                      >
                        {t("availability.remove")}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {clashes.size > 0 ? (
        <p className="notice notice-danger" role="alert">
          {t("availability.clashExplain", { n: buffer })}
        </p>
      ) : null}

      <div className="btn-row">
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => {
            setSaved(false);
            setBlocks((cur) => [...cur, { id: `b${counter}`, venueId: coach.venueIds[0], weekday: 5, startHour: 8, endHour: 12 }]);
            setCounter((c) => c + 1);
          }}
        >
          {t("availability.add")}
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={clashes.size > 0 || invalid.length > 0}
          onClick={() => setSaved(true)}
        >
          {t("availability.save")}
        </button>
        {saved ? (
          <p role="status" className="tag tag-court" style={{ alignSelf: "center" }}>
            {t("availability.saved")}
          </p>
        ) : null}
      </div>
    </div>
  );
}
