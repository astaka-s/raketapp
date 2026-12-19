import { getI18n } from "@/i18n/server";
import { LEVELS, ME, SKILLS, coachById, myRecord, playerById } from "@/lib/data";
import { formatDay, formatPercent, formatRating } from "@/lib/format";
import { nextLevel } from "@/lib/rules";
import { PlayerAvatar } from "@/components/profile-photo";

export async function generateMetadata({ params }: PageProps<"/[lang]/player/progress">) {
  const { t } = await getI18n(params);
  return { title: t("nav.player.progress") };
}

function Pips({ value, label }: { value: number; label: string }) {
  return (
    <span className="pips" role="img" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} data-on={n <= value} />
      ))}
    </span>
  );
}

export default async function ProgressPage({ params }: PageProps<"/[lang]/player/progress">) {
  const { t, locale } = await getI18n(params);
  const me = playerById(ME)!;
  const [prev, latest] = myRecord.assessments;
  const history = myRecord.ratingHistory;
  const done = myRecord.checklist.filter((c) => c.done).length;
  const next = nextLevel(myRecord.level);
  const attendance = myRecord.attendance.attended / myRecord.attendance.scheduled;
  const currentIndex = LEVELS.findIndex((l) => l.id === myRecord.level);

  // Rating chart: y from the lowest to highest point, padded by 0.1.
  const lo = Math.min(...history) - 10;
  const hi = Math.max(...history) + 10;
  const W = 520;
  const H = 180;
  const x = (i: number) => 24 + (i * (W - 48)) / (history.length - 1);
  const y = (v: number) => H - 24 - ((v - lo) / (hi - lo)) * (H - 48);
  const points = history.map((v, i) => `${x(i)},${y(v)}`).join(" ");

  return (
    <div className="page stack-xl">
      <div className="page-head" style={{ marginBottom: 0 }}>
        <div className="row" style={{ gap: "var(--s4)" }}>
          <PlayerAvatar name={me.name} size="md" />
          <div>
            <h1 className="display">{t("progress.title")}</h1>
            <p className="muted">{t("progress.intro")}</p>
          </div>
        </div>
      </div>

      <section aria-labelledby="path-heading" className="stack">
        <h2 id="path-heading" className="h2">
          {t("progress.pathway")}
        </h2>
        <ol className="row" style={{ gap: 0, alignItems: "stretch" }}>
          {LEVELS.map((l, i) => {
            const state = i < currentIndex ? "done" : i === currentIndex ? "current" : "ahead";
            return (
              <li
                key={l.id}
                aria-current={state === "current" ? "step" : undefined}
                style={{
                  flex: "1 1 110px",
                  padding: "var(--s3) var(--s4)",
                  borderTop: `6px solid ${state === "ahead" ? "var(--line-soft)" : "var(--court-text)"}`,
                  background: state === "current" ? "var(--court)" : "transparent",
                  color: state === "current" ? "var(--on-court)" : "var(--ink)",
                }}
              >
                <p className="label">{t(`levels.${l.id}`)}</p>
                <p className="small" style={{ color: state === "current" ? "var(--on-court-2)" : "var(--ink-2)" }}>
                  {formatRating(l.min, locale)}–{formatRating(Math.min(l.max - 1, 500), locale)}
                </p>
                <p className="small">{t(`progress.state.${state}`)}</p>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="split">
        <section aria-labelledby="skills-heading" className="stack">
          <div className="row-between">
            <h2 id="skills-heading" className="h2">
              {t("progress.skills")}
            </h2>
            <p className="muted small">
              {t("progress.assessedBy", {
                coach: coachById(latest.coachId)?.name ?? "",
                date: formatDay(`${latest.date}T05:00:00Z`, "Asia/Jakarta", locale),
              })}
            </p>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">{t("progress.skill")}</th>
                  <th scope="col">{t("progress.score")}</th>
                  <th scope="col" className="right">
                    {t("progress.change")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {SKILLS.map((s) => {
                  const diff = latest.scores[s] - prev.scores[s];
                  return (
                    <tr key={s}>
                      <th scope="row" style={{ fontWeight: 600 }}>
                        {t(`skills.${s}`)}
                      </th>
                      <td>
                        <span className="row" style={{ gap: "var(--s2)" }}>
                          <Pips value={latest.scores[s]} label={t("progress.pipsLabel", { n: latest.scores[s] })} />
                          <span className="num">{latest.scores[s]}/5</span>
                        </span>
                      </td>
                      <td className="right">
                        {diff > 0 ? t("progress.up", { n: diff }) : diff < 0 ? t("progress.down", { n: -diff }) : t("progress.same")}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <blockquote className="notice" style={{ margin: 0 }}>
            <p>{t(`sample.${latest.note}`)}</p>
          </blockquote>
        </section>

        <div className="stack-lg">
          <section aria-labelledby="rating-heading" className="stack-sm">
            <h2 id="rating-heading" className="h2">
              {t("progress.ratingTitle", { n: history.length })}
            </h2>
            <figure className="chart">
              <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby="rating-desc">
                <desc id="rating-desc">
                  {t("progress.ratingDesc", {
                    from: formatRating(history[0], locale),
                    to: formatRating(history.at(-1)!, locale),
                  })}
                </desc>
                {[lo + 10, hi - 10].map((v) => (
                  <g key={v}>
                    <line x1={24} x2={W - 24} y1={y(v)} y2={y(v)} stroke="var(--line-soft)" strokeWidth={1} />
                    <text x={0} y={y(v) + 4} fontSize={13} fill="var(--ink-2)">
                      {formatRating(v, locale)}
                    </text>
                  </g>
                ))}
                <polyline points={points} fill="none" stroke="var(--court-text)" strokeWidth={3.5} strokeLinejoin="round" />
                {history.map((v, i) => (
                  <circle key={i} cx={x(i)} cy={y(v)} r={i === history.length - 1 ? 7 : 4} fill={i === history.length - 1 ? "var(--ball)" : "var(--court-text)"} stroke="var(--ink)" strokeWidth={i === history.length - 1 ? 2 : 0} />
                ))}
              </svg>
              <figcaption className="small muted">
                {t("progress.ratingNow", {
                  rating: formatRating(me.rating, locale),
                  reliability: formatPercent(me.reliability / 100, locale),
                })}
              </figcaption>
            </figure>
          </section>

          <section aria-labelledby="att-heading" className="stack-sm">
            <h2 id="att-heading" className="h2">
              {t("progress.attendance")}
            </h2>
            <p>
              <span className="big-num" style={{ fontSize: "3rem" }}>
                {formatPercent(attendance, locale)}
              </span>{" "}
              <span className="muted">
                {t("progress.attendanceOf", {
                  attended: myRecord.attendance.attended,
                  scheduled: myRecord.attendance.scheduled,
                })}
              </span>
            </p>
          </section>

          {next ? (
            <section aria-labelledby="check-heading" className="stack-sm">
              <h2 id="check-heading" className="h2">
                {t("progress.checklistTitle", { level: t(`levels.${myRecord.level}`), done, total: myRecord.checklist.length })}
              </h2>
              <ul className="stack-sm">
                {myRecord.checklist.map((c) => (
                  <li key={c.id} className="row" style={{ gap: "var(--s2)" }}>
                    <span aria-hidden="true" className="num" style={{ width: 20 }}>
                      {c.done ? "✓" : "○"}
                    </span>
                    <span>{t(`checklist.${c.id}`)}</span>
                    <span className="sr-only">{c.done ? t("progress.done") : t("progress.notYet")}</span>
                  </li>
                ))}
              </ul>
              <p className="hint">
                {t("progress.promotionRule", { level: t(`levels.${next.id}`), rating: formatRating(next.min, locale) })}
              </p>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
