"use client";

import Link from "next/link";
import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { CHECKLISTS, LEVELS, ME, TODAY, addDays, myRecord, playerById, type LevelId } from "@/lib/data";
import { formatDay, formatRating } from "@/lib/format";
import { clearRoadmap, saveRoadmap, useRoadmap } from "@/lib/store";

const MONTH_CHOICES = [3, 6, 12];

/**
 * AC-1/AC-2 for the player: pick a target level and a deadline; the roadmap lists
 * what each promotion still needs, from the player's own checklist and rating.
 */
export function RoadmapPlanner() {
  const { t, locale } = useI18n();
  const saved = useRoadmap();
  const [editing, setEditing] = useState(false);
  const rating = playerById(ME)!.rating;
  const current = myRecord.level;
  const currentIdx = LEVELS.findIndex((l) => l.id === current);
  const above = LEVELS.slice(currentIdx + 1);

  if (above.length === 0) {
    return <p className="muted">{t("playerAcademy.topLevel")}</p>;
  }
  if (!saved || editing) {
    return (
      <TargetForm
        levels={above.map((l) => l.id)}
        initial={saved}
        onSaved={() => setEditing(false)}
        onCancel={saved ? () => setEditing(false) : undefined}
      />
    );
  }

  const targetIdx = LEVELS.findIndex((l) => l.id === saved.target);
  const target = LEVELS[targetIdx];
  const deadline = addDays(TODAY, Math.round(saved.months * 30.4));
  const gain = Math.max(target.min - rating, 0);
  const history = myRecord.ratingHistory;
  const recent = history[history.length - 1] - history[0];
  const steps = LEVELS.slice(currentIdx, targetIdx).map((from, i) => {
    const to = LEVELS[currentIdx + i + 1];
    const isCurrent = from.id === current;
    const left = isCurrent
      ? myRecord.checklist.filter((c) => !c.done).map((c) => c.id)
      : (CHECKLISTS[from.id] ?? []);
    return { from: from.id, to: to.id, minRating: to.min, isCurrent, left };
  });

  return (
    <div className="stack">
      <div className="row-between">
        <p className="h3">
          {t("playerAcademy.targetSummary", {
            level: t(`levels.${saved.target}`),
            date: formatDay(`${deadline}T05:00:00Z`, "Asia/Jakarta", locale),
          })}
        </p>
        <div className="btn-row">
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setEditing(true)}>
            {t("playerAcademy.changeTarget")}
          </button>
          <button type="button" className="btn btn-ghost btn-small" onClick={clearRoadmap}>
            {t("playerAcademy.clearTarget")}
          </button>
        </div>
      </div>

      <p className="muted">
        {gain > 0
          ? t("playerAcademy.pace", {
              gain: formatRating(gain, locale),
              months: saved.months,
              perMonth: formatRating(Math.ceil(gain / saved.months), locale),
              recent: formatRating(recent, locale),
              n: history.length,
            })
          : t("playerAcademy.ratingReached")}
      </p>

      <ol className="roadmap">
        {steps.map((s, i) => (
          <li key={s.from} data-current={s.isCurrent}>
            <p className="label muted">{t("playerAcademy.step", { n: i + 1 })}</p>
            <h3 className="h3">
              {t(`levels.${s.from}`)} → {t(`levels.${s.to}`)}
            </h3>
            <ul className="stack-sm small">
              <li>
                {s.left.length === 0
                  ? t("playerAcademy.checklistDone", { level: t(`levels.${s.from}`) })
                  : s.isCurrent
                    ? t("playerAcademy.checklistLeft", { n: s.left.length, items: s.left.map((id) => t(`checklist.${id}`)).join(", ") })
                    : t("playerAcademy.checklistAll", { n: s.left.length, level: t(`levels.${s.from}`) })}
              </li>
              <li>
                {s.isCurrent
                  ? t("playerAcademy.ratingNeededNow", { rating: formatRating(s.minRating, locale), now: formatRating(rating, locale) })
                  : t("playerAcademy.ratingNeeded", { rating: formatRating(s.minRating, locale) })}
              </li>
              <li>{t("playerAcademy.testWithCoach")}</li>
            </ul>
            {s.isCurrent ? (
              <div className="btn-row" style={{ marginTop: "var(--s3)" }}>
                <Link href={`/${locale}/player/academy/classes`} className="btn btn-secondary btn-small">
                  {t("playerAcademy.findClass")}
                </Link>
                <Link href={`/${locale}/player/academy/clinics`} className="btn btn-ghost btn-small">
                  {t("playerAcademy.findClinic")}
                </Link>
              </div>
            ) : null}
          </li>
        ))}
      </ol>
    </div>
  );
}

function TargetForm({
  levels,
  initial,
  onSaved,
  onCancel,
}: {
  levels: LevelId[];
  initial?: { target: LevelId; months: number };
  onSaved: () => void;
  onCancel?: () => void;
}) {
  const { t } = useI18n();
  const [target, setTarget] = useState<LevelId>(initial?.target ?? levels[0]);
  const [months, setMonths] = useState(initial?.months ?? 6);
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        saveRoadmap({ target, months });
        onSaved();
      }}
    >
      <p className="muted">{t("playerAcademy.targetIntro")}</p>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="rm-target">{t("playerAcademy.targetLevel")}</label>
          <select id="rm-target" className="select" value={target} onChange={(e) => setTarget(e.target.value as LevelId)}>
            {levels.map((l) => (
              <option key={l} value={l}>
                {t(`levels.${l}`)}
              </option>
            ))}
          </select>
        </div>
        <fieldset className="stack-sm">
          <legend>{t("playerAcademy.within")}</legend>
          <div className="chips">
            {MONTH_CHOICES.map((m) => (
              <label key={m} className="chip">
                <input type="radio" name="months" checked={months === m} onChange={() => setMonths(m)} />
                {t("playerAcademy.months", { n: m })}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      <div className="btn-row">
        <button type="submit" className="btn btn-primary">
          {t("playerAcademy.saveTarget")}
        </button>
        {onCancel ? (
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            {t("common.cancel")}
          </button>
        ) : null}
      </div>
    </form>
  );
}
