import Link from "next/link";
import { getI18n } from "@/i18n/server";
import { ME, myMatches, playerById, venueById } from "@/lib/data";
import { formatDay, formatRating } from "@/lib/format";
import { AutoMatch, OpenMatchList } from "@/components/match-finder";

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
      <div className="split">
        <AutoMatch />
        <OpenMatchList />
      </div>
      <section className="stack" aria-labelledby="history-heading">
        <h2 id="history-heading" className="h2">
          {t("match.historyTitle")}
        </h2>
        <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="history-heading">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">{t("match.col.date")}</th>
                <th scope="col">{t("match.col.teams")}</th>
                <th scope="col">{t("match.col.type")}</th>
                <th scope="col">{t("match.col.score")}</th>
                <th scope="col" className="right">
                  {t("match.col.rating")}
                </th>
              </tr>
            </thead>
            <tbody>
              {myMatches.map((m) => {
                const v = venueById(m.venueId)!;
                return (
                  <tr key={m.id}>
                    <td>
                      {formatDay(m.start, v.timezone, locale)}
                      <span className="muted small" style={{ display: "block" }}>
                        {v.name}
                      </span>
                    </td>
                    <td>
                      {names(m.teamA)} {t("common.vs")} {names(m.teamB)}
                    </td>
                    <td>{t(`match.type.${m.type}`)}</td>
                    <td className="num">
                      {m.sets ? (
                        m.sets.map((s) => `${s[0]}-${s[1]}`).join(", ")
                      ) : (
                        <Link href={`/${locale}/player/matches/${m.id}`}>{t("player.home.enterScore")}</Link>
                      )}
                    </td>
                    <td className="right num">
                      {m.ratingChange !== undefined
                        ? `${m.ratingChange >= 0 ? "+" : "−"}${formatRating(Math.abs(m.ratingChange), locale)}`
                        : t("match.pending")}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="hint">{t("match.ratingChangeHint")}</p>
      </section>
    </div>
  );
}
