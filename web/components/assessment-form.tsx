"use client";

import Link from "next/link";
import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { CHECKLISTS, SKILLS, type ClassRosterAthlete, type Skill } from "@/lib/data";
import { formatRating } from "@/lib/format";
import { nextLevel } from "@/lib/rules";

/** CO-5 rubric, AC-8 checklist ticks and the AC-9 promotion test in one form. */
export function AssessmentForm({ athlete }: { athlete: ClassRosterAthlete }) {
  const { t, locale } = useI18n();
  const items = CHECKLISTS[athlete.level] ?? [];
  const [scores, setScores] = useState<Partial<Record<Skill, number>>>({});
  const [ticks, setTicks] = useState<string[]>(items.slice(0, athlete.checklistDone));
  const [note, setNote] = useState("");
  const [video, setVideo] = useState("");
  const [testResult, setTestResult] = useState<"" | "pass" | "notyet">("");
  const [errors, setErrors] = useState<{ scores?: boolean; video?: boolean; test?: boolean }>({});
  const [done, setDone] = useState<null | "saved" | "promoted">(null);

  const next = nextLevel(athlete.level);
  const checklistFull = items.length > 0 && ticks.length === items.length;
  const eligible = Boolean(next && checklistFull && athlete.rating >= next.min);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const missing = SKILLS.some((s) => !scores[s]);
    let badVideo = false;
    if (video.trim()) {
      try {
        const u = new URL(video.trim());
        badVideo = !/^https?:$/.test(u.protocol);
      } catch {
        badVideo = true;
      }
    }
    const testMissing = eligible && !testResult;
    setErrors({ scores: missing, video: badVideo, test: testMissing });
    if (missing || badVideo || testMissing) return;
    setDone(eligible && testResult === "pass" ? "promoted" : "saved");
  };

  if (done) {
    return (
      <div className="stack">
        {done === "promoted" && next ? (
          <div className="court stack">
            <p className="label on-court-2">{t("assess.promotedLabel")}</p>
            <p className="display">{t(`levels.${next.id}`)}</p>
            <p>{t("assess.promotedBody", { name: athlete.name, level: t(`levels.${next.id}`) })}</p>
          </div>
        ) : (
          <p className="notice" role="status">
            {t("assess.savedBody", { name: athlete.name })}
          </p>
        )}
        <div className="btn-row">
          <Link href={`/${locale}/coach`} className="btn btn-secondary btn-small">
            {t("assess.backToday")}
          </Link>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setDone(null)}>
            {t("assess.editAgain")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <form className="stack-xl" onSubmit={submit} noValidate>
      <section className="stack" aria-labelledby="rubric-heading">
        <h2 id="rubric-heading" className="h2">
          {t("assess.rubric")}
        </h2>
        <p className="muted small">{t("assess.rubricHint")}</p>
        {errors.scores ? (
          <p className="error-text" role="alert">
            {t("assess.scoresMissing")}
          </p>
        ) : null}
        <div className="stack">
          {SKILLS.map((s) => (
            <fieldset key={s} className="row-between" style={{ borderBottom: "1px solid var(--line-soft)", paddingBottom: "var(--s3)" }}>
              <legend className="h3" style={{ float: "left", minWidth: 140 }}>
                {t(`skills.${s}`)}
              </legend>
              <div className="chips">
                {[1, 2, 3, 4, 5].map((n) => (
                  <label key={n} className="chip" style={{ minWidth: 48, justifyContent: "center" }}>
                    <input
                      type="radio"
                      name={`score-${s}`}
                      value={n}
                      checked={scores[s] === n}
                      onChange={() => setScores((c) => ({ ...c, [s]: n }))}
                    />
                    <span className="num">{n}</span>
                    <span className="sr-only">{t("assess.outOf5")}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
      </section>

      {items.length > 0 ? (
        <section className="stack-sm" aria-labelledby="checklist-heading">
          <h2 id="checklist-heading" className="h2">
            {t("assess.checklist", { level: t(`levels.${athlete.level}`), done: ticks.length, total: items.length })}
          </h2>
          <ul className="cols" style={{ gap: 0 }}>
            {items.map((id) => (
              <li key={id}>
                <label className="check-row" htmlFor={`ck-${id}`}>
                  <input
                    id={`ck-${id}`}
                    type="checkbox"
                    checked={ticks.includes(id)}
                    onChange={(e) =>
                      setTicks((cur) => (e.target.checked ? [...cur, id] : cur.filter((x) => x !== id)))
                    }
                  />
                  {t(`checklist.${id}`)}
                </label>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {next ? (
        <section className="stack-sm" aria-labelledby="promo-heading" aria-live="polite">
          <h2 id="promo-heading" className="h2">
            {t("assess.promotionTest", { level: t(`levels.${next.id}`) })}
          </h2>
          {eligible ? (
            <fieldset className="stack-sm">
              <legend>{t("assess.testResult")}</legend>
              <div className="chips">
                {(["pass", "notyet"] as const).map((r) => (
                  <label key={r} className="chip">
                    <input type="radio" name="test" value={r} checked={testResult === r} onChange={() => setTestResult(r)} />
                    {t(`assess.result.${r}`)}
                  </label>
                ))}
              </div>
              {errors.test ? (
                <p className="error-text" role="alert">
                  {t("assess.testMissing")}
                </p>
              ) : null}
            </fieldset>
          ) : (
            <p className="muted">
              {t("assess.notEligible", {
                left: items.length - ticks.length,
                rating: formatRating(next.min, locale),
                current: formatRating(athlete.rating, locale),
              })}
            </p>
          )}
        </section>
      ) : null}

      <section className="stack" aria-labelledby="notes-heading">
        <h2 id="notes-heading" className="h2">
          {t("assess.notes")}
        </h2>
        <div className="field">
          <label htmlFor="note">{t("assess.noteLabel")}</label>
          <textarea id="note" className="textarea" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("assess.notePlaceholder")} />
        </div>
        <div className="field">
          <label htmlFor="video">{t("assess.videoLabel")}</label>
          <input
            id="video"
            type="url"
            className="input"
            inputMode="url"
            value={video}
            onChange={(e) => setVideo(e.target.value)}
            placeholder="https://"
            aria-invalid={errors.video ? true : undefined}
            aria-describedby={errors.video ? "video-error" : "video-hint"}
          />
          {errors.video ? (
            <p id="video-error" className="error-text">
              {t("assess.videoInvalid")}
            </p>
          ) : (
            <p id="video-hint" className="hint">
              {t("assess.videoHint")}
            </p>
          )}
        </div>
      </section>

      <div>
        <button type="submit" className="btn btn-primary">
          {t("assess.save")}
        </button>
      </div>
    </form>
  );
}
