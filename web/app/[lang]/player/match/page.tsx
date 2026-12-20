import { AreaNote } from "@/components/area-note";
import Link from "next/link";
import { Suspense } from "react";
import { getI18n } from "@/i18n/server";
import { ME, myMatches, playerById, venueById } from "@/lib/data";
import { formatDay, formatRating } from "@/lib/format";
import { matchWinner } from "@/lib/rules";
import { AutoMatch, OpenMatchList } from "@/components/match-finder";
import { HostMabar } from "@/components/host-mabar";
import { Sparring } from "@/components/sparring";
import { RateVenueButton } from "@/components/venue-rating";

export async function generateMetadata({ params }: PageProps<"/[lang]/player/match">) {
  const { t } = await getI18n(params);
  return { title: t("nav.player.match") };
}

export default async function MatchPage({ params }: PageProps<"/[lang]/player/match">) {
  const { t, locale } = await getI18n(params);
  const names = (ids: string[]) => ids.map((id) => (id === ME ? t("book.you") : playerById(id)?.name)).join(" & ");

  return (
    <div className="page stack-xl">
      <div className="page-head" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="display">{t("match.title")}</h1>
          <p className="muted">{t("match.intro")}</p>
        </div>
      </div>
      <nav className="jump-nav" aria-label={t("match.jumpLabel")}>
        <a href="#auto-heading">{t("match.jump.auto")}</a>
        <a href="#open-heading">{t("match.jump.open")}</a>
        <a href="#host-heading">{t("match.jump.host")}</a>
        <a href="#sparring-heading">{t("match.jump.sparring")}</a>
        <a href="#history-heading">{t("match.jump.history")}</a>
      </nav>
      <AreaNote />
      <div className="split">
        <AutoMatch />
        <Suspense fallback={null}>
          <OpenMatchList />
        </Suspense>
      </div>
      <Suspense fallback={null}>
        <HostMabar />
      </Suspense>
      <Suspense fallback={null}>
        <Sparring />
      </Suspense>
      <section className="panel stack" aria-labelledby="history-heading">
        <h2 id="history-heading" className="h2">
          {t("match.historyTitle")}
        </h2>
        <ol className="match-log">
          {myMatches.map((m) => {
            const v = venueById(m.venueId)!;
            const mineIsA = m.teamA.includes(ME);
            const winner = m.sets ? matchWinner(m.sets.map(([a, b]) => ({ a, b }))) : null;
            const iWon = winner ? (winner === "a") === mineIsA : null;
            const score = m.sets?.map((s) => `${s[0]}-${s[1]}`).join(", ");
            const teams = [
              { key: "a" as const, ids: m.teamA, mine: mineIsA, games: m.sets?.map((s) => s[0]) },
              { key: "b" as const, ids: m.teamB, mine: !mineIsA, games: m.sets?.map((s) => s[1]) },
            ];
            const delta = m.ratingChange;
            return (
              <li key={m.id} className="match-card">
                <div className="match-card-head">
                  <p className="small">
                    <strong>{formatDay(m.start, v.timezone, locale)}</strong>
                    <span className="muted"> · {v.name}</span>
                  </p>
                  <span className="tag">{t(`match.type.${m.type}`)}</span>
                </div>

                {score ? (
                  <p className="sr-only">
                    {t("match.summary", {
                      a: names(m.teamA),
                      b: names(m.teamB),
                      score,
                      result: iWon ? t("match.won") : t("match.lost"),
                    })}
                  </p>
                ) : null}
                <div className="scoreboard" aria-hidden={score ? true : undefined}>
                  {teams.map((team) => (
                    <div key={team.key} className="scoreboard-row" data-won={winner === team.key || undefined}>
                      <span className="scoreboard-names">
                        {names(team.ids)}
                        {team.mine ? <span className="scoreboard-you">{t("match.you")}</span> : null}
                      </span>
                      <span className="scoreboard-sets num">
                        {team.games
                          ? team.games.map((g, i) => (
                              <span key={i} data-set-won={m.sets![i][team.key === "a" ? 0 : 1] > m.sets![i][team.key === "a" ? 1 : 0] || undefined}>
                                {g}
                              </span>
                            ))
                          : <span className="muted">–</span>}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="match-card-foot">
                  {m.sets ? (
                    <>
                      <span className={`tag ${iWon ? "tag-solid" : ""}`}>{iWon ? t("match.won") : t("match.lost")}</span>
                      {delta !== undefined ? (
                        <span className="match-delta num" data-dir={delta >= 0 ? "up" : "down"}>
                          <span aria-hidden="true">{delta >= 0 ? "▲" : "▼"} </span>
                          {Math.abs(delta) < 5
                            ? t(delta >= 0 ? "match.ratingUpSmall" : "match.ratingDownSmall")
                            : `${t("match.ratingLabel")} ${delta >= 0 ? "+" : "−"}${formatRating(Math.abs(delta), locale)}`}
                        </span>
                      ) : null}
                      <span className="match-card-action">
                        <RateVenueButton venueId={m.venueId} matchId={m.id} />
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="muted small">{t("match.awaitingScore")}</span>
                      <Link className="btn btn-primary btn-small match-card-action" href={`/${locale}/player/matches/${m.id}`}>
                        {t("player.home.enterScore")}
                      </Link>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
        <p className="hint">{t("match.ratingChangeHint")}</p>
      </section>
    </div>
  );
}
