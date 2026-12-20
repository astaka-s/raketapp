import { getI18n } from "@/i18n/server";
import { CompetitionHub } from "@/components/competition-manager";
import { ME, courtById, playerById, venueById } from "@/lib/data";
import { WIN_POINTS, competitions, standings } from "@/lib/features";
import { formatDay, formatTime } from "@/lib/format";

export async function generateMetadata({ params }: PageProps<"/[lang]/player/competitions">) {
  const { t } = await getI18n(params);
  return { title: t("nav.player.competitions") };
}

export default async function CompetitionsPage({ params }: PageProps<"/[lang]/player/competitions">) {
  const { t, locale } = await getI18n(params);
  const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");

  return (
    <div className="page stack-xl">
      <div className="page-head" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="display">{t("competitions.title")}</h1>
          <p className="muted">{t("competitions.intro")}</p>
        </div>
      </div>
      <CompetitionHub role="player" />
      {competitions.map((c) => {
        const venue = venueById(c.venueId)!;
        const team = (id: string) => c.teams.find((x) => x.id === id)!;
        const teamName = (id: string) =>
          team(id)
            .players.map((p) => (p === ME ? t("book.you") : playerById(p)?.name))
            .join(" & ");
        const mine = c.teams.find((x) => x.players.includes(ME));
        const table = standings(c);
        const myRank = mine ? table.findIndex((r) => r.teamId === mine.id) + 1 : 0;
        const myFixtures = c.fixtures.filter((f) => mine && (f.a === mine.id || f.b === mine.id));
        return (
          <section key={c.id} className="stack-lg" aria-labelledby={`${c.id}-heading`}>
            <div className="stack-sm">
              <h2 id={`${c.id}-heading`} className="h2">
                {c.name}
              </h2>
              <p className="small muted">
                {venue.name} · {t(`levels.${c.level}`)} ·{" "}
                {formatDay(`${c.start}T05:00:00Z`, venue.timezone, locale)}–
                {formatDay(`${c.end}T05:00:00Z`, venue.timezone, locale)}
              </p>
            </div>

            {mine ? (
              <div className="court stack-sm">
                <p className="label on-court-2">{t("competitions.yourTeam", { team: teamName(mine.id) })}</p>
                <p className="big-num" style={{ fontSize: "clamp(2.2rem, 6vw, 3rem)" }}>
                  {t("competitions.rank", { rank: myRank, total: table.length })}
                </p>
                {myFixtures[0] ? (
                  <p>
                    {t("competitions.next", {
                      opponent: teamName(myFixtures[0].a === mine.id ? myFixtures[0].b : myFixtures[0].a),
                      when: `${formatDay(myFixtures[0].start, venue.timezone, locale)} ${formatTime(myFixtures[0].start, venue.timezone, locale)}`,
                      court: courtById(myFixtures[0].courtId)?.name ?? "",
                    })}
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className="table-wrap" tabIndex={0} role="region" aria-labelledby={`${c.id}-table`}>
              <table className="table standings">
                <caption id={`${c.id}-table`} className="sr-only">
                  {t("competitions.tableCaption", { name: c.name })}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">#</th>
                    <th scope="col">{t("competitions.col.team")}</th>
                    <th scope="col" className="right">
                      <abbr title={t("competitions.col.playedLong")}>{t("competitions.col.played")}</abbr>
                    </th>
                    <th scope="col" className="right">
                      <abbr title={t("competitions.col.wonLong")}>{t("competitions.col.won")}</abbr>
                    </th>
                    <th scope="col" className="right">
                      <abbr title={t("competitions.col.lostLong")}>{t("competitions.col.lost")}</abbr>
                    </th>
                    <th scope="col" className="right">{t("competitions.col.sets")}</th>
                    <th scope="col" className="right">{t("competitions.col.games")}</th>
                    <th scope="col" className="right">{t("competitions.col.points")}</th>
                  </tr>
                </thead>
                <tbody>
                  {table.map((r, i) => (
                    <tr key={r.teamId} data-mine={r.teamId === mine?.id || undefined}>
                      <td className="num">{i + 1}</td>
                      <th scope="row">{teamName(r.teamId)}</th>
                      <td className="right num">{r.played}</td>
                      <td className="right num">{r.won}</td>
                      <td className="right num">{r.lost}</td>
                      <td className="right num">{signed(r.setsFor - r.setsAgainst)}</td>
                      <td className="right num">{signed(r.gamesFor - r.gamesAgainst)}</td>
                      <td className="right num">
                        <strong>{r.points}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="hint">{t("competitions.rules", { points: WIN_POINTS })}</p>

            <div className="split">
              <section className="stack-sm" aria-labelledby={`${c.id}-results`}>
                <h3 id={`${c.id}-results`} className="h3">
                  {t("competitions.results")}
                </h3>
                <ul className="list">
                  {c.results.map((r, i) => (
                    <li key={i} className="row-between">
                      <span className="small">
                        {teamName(r.a)} {t("common.vs")} {teamName(r.b)}
                      </span>
                      <span className="num small">{r.sets.map((s) => `${s.a}-${s.b}`).join(", ")}</span>
                    </li>
                  ))}
                </ul>
              </section>
              <section className="stack-sm" aria-labelledby={`${c.id}-fixtures`}>
                <h3 id={`${c.id}-fixtures`} className="h3">
                  {t("competitions.fixtures")}
                </h3>
                <ul className="list">
                  {c.fixtures.map((f, i) => (
                    <li key={i} className="row-between">
                      <span className="small">
                        {teamName(f.a)} {t("common.vs")} {teamName(f.b)}
                      </span>
                      <span className="small muted">
                        {formatDay(f.start, venue.timezone, locale)} {formatTime(f.start, venue.timezone, locale)} ·{" "}
                        {t("common.court")} {courtById(f.courtId)?.name}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </section>
        );
      })}
    </div>
  );
}
