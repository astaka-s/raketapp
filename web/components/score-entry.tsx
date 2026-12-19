"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { ME, playerById, type PastMatch } from "@/lib/data";
import { matchWinner, validateSet, type SetError, type SetScore } from "@/lib/rules";

type Draft = { a: string; b: string; ta: string; tb: string };
const blank: Draft = { a: "", b: "", ta: "", tb: "" };

function toSet(d: Draft): SetScore {
  const n = (v: string) => (v.trim() === "" ? Number.NaN : Number(v));
  return {
    a: n(d.a),
    b: n(d.b),
    tiebreakA: d.ta.trim() === "" ? undefined : n(d.ta),
    tiebreakB: d.tb.trim() === "" ? undefined : n(d.tb),
  };
}

export function ScoreEntry({ match }: { match: PastMatch }) {
  const { t } = useI18n();
  const [sets, setSets] = useState<Draft[]>([blank, blank]);
  const [errors, setErrors] = useState<Array<SetError | null>>([]);
  const [matchError, setMatchError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const name = (id: string) => (id === ME ? t("book.you") : playerById(id)?.name ?? "");
  const teamA = match.teamA.map(name).join(" & ");
  const teamB = match.teamB.map(name).join(" & ");

  const update = (i: number, key: keyof Draft, value: string) =>
    setSets((cur) => cur.map((s, j) => (j === i ? { ...s, [key]: value.replace(/[^0-9]/g, "").slice(0, 2) } : s)));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = sets.map(toSet);
    const errs = parsed.map(validateSet);
    setErrors(errs);
    if (errs.some(Boolean)) {
      setMatchError("");
      return;
    }
    const firstTwo = matchWinner(parsed.slice(0, 2));
    if (parsed.length === 2 && !firstTwo) {
      setMatchError(t("score.needThird"));
      return;
    }
    if (parsed.length === 3 && (firstTwo || !matchWinner(parsed))) {
      setMatchError(t("score.noThird"));
      return;
    }
    setMatchError("");
    setSubmitted(true);
  };

  if (submitted) {
    return (
      <div className="notice" role="status">
        <p className="h3">{t("score.submittedTitle")}</p>
        <p>{t("score.submittedBody", { team: teamB })}</p>
        <p className="num" style={{ marginTop: "var(--s2)" }}>
          {sets.map((s) => `${s.a}-${s.b}${s.ta ? ` (${s.ta}-${s.tb})` : ""}`).join(", ")}
        </p>
        <button type="button" className="link-btn" onClick={() => setSubmitted(false)}>
          {t("score.edit")}
        </button>
      </div>
    );
  }

  return (
    <form className="stack-lg" onSubmit={submit} noValidate>
      <div className="row" style={{ gap: "var(--s5)" }}>
        <p className="h3">
          <span className="label muted" style={{ display: "block" }}>
            {t("match.teamA")}
          </span>
          {teamA}
        </p>
        <p className="h3">
          <span className="label muted" style={{ display: "block" }}>
            {t("match.teamB")}
          </span>
          {teamB}
        </p>
      </div>
      {sets.map((s, i) => {
        const err = errors[i];
        const tiebreak = (Number(s.a) === 7 && Number(s.b) === 6) || (Number(s.a) === 6 && Number(s.b) === 7);
        const errId = `set-${i}-error`;
        return (
          <fieldset key={i} className="stack-sm" aria-describedby={err ? errId : undefined}>
            <legend className="label">{t("score.set", { n: i + 1 })}</legend>
            <div className="row">
              <label className="sr-only" htmlFor={`s${i}a`}>
                {t("score.gamesFor", { team: teamA, n: i + 1 })}
              </label>
              <input id={`s${i}a`} className="input input-num" inputMode="numeric" value={s.a} aria-invalid={Boolean(err)} onChange={(e) => update(i, "a", e.target.value)} />
              <span aria-hidden="true" className="num">
                –
              </span>
              <label className="sr-only" htmlFor={`s${i}b`}>
                {t("score.gamesFor", { team: teamB, n: i + 1 })}
              </label>
              <input id={`s${i}b`} className="input input-num" inputMode="numeric" value={s.b} aria-invalid={Boolean(err)} onChange={(e) => update(i, "b", e.target.value)} />
              {tiebreak ? (
                <>
                  <span className="small muted">{t("score.tiebreak")}</span>
                  <label className="sr-only" htmlFor={`s${i}ta`}>
                    {t("score.tiebreakFor", { team: teamA })}
                  </label>
                  <input id={`s${i}ta`} className="input input-num" inputMode="numeric" value={s.ta} onChange={(e) => update(i, "ta", e.target.value)} />
                  <label className="sr-only" htmlFor={`s${i}tb`}>
                    {t("score.tiebreakFor", { team: teamB })}
                  </label>
                  <input id={`s${i}tb`} className="input input-num" inputMode="numeric" value={s.tb} onChange={(e) => update(i, "tb", e.target.value)} />
                </>
              ) : null}
            </div>
            {err ? (
              <p id={errId} className="error-text">
                {t(`score.errors.${err}`)}
              </p>
            ) : null}
          </fieldset>
        );
      })}
      <div className="btn-row">
        {sets.length === 2 ? (
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setSets((c) => [...c, blank])}>
            {t("score.addThird")}
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={() => {
              setSets((c) => c.slice(0, 2));
              setErrors((c) => c.slice(0, 2));
            }}
          >
            {t("score.removeThird")}
          </button>
        )}
      </div>
      {matchError ? (
        <p className="error-text" role="alert">
          {matchError}
        </p>
      ) : null}
      <p className="hint">{t("score.rulesHint")}</p>
      <div>
        <button type="submit" className="btn btn-primary">
          {t("score.submit")}
        </button>
      </div>
    </form>
  );
}
