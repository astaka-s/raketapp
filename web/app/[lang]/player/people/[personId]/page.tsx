import Link from "next/link";
import { notFound } from "next/navigation";
import { getI18n } from "@/i18n/server";
import { locales } from "@/i18n/config";
import { ME, venueById } from "@/lib/data";
import { formatDay, formatRating } from "@/lib/format";
import { levelOf, matchWinner } from "@/lib/rules";
import { allPeople, matchesWith, personById } from "@/lib/social";
import { Avatar, FollowButton, FollowCounts, FollowingFeed } from "@/components/social";

export function generateStaticParams() {
  return locales.flatMap((lang) => allPeople().map((p) => ({ lang, personId: p.data.id })));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/player/people/[personId]">) {
  const { personId } = await params;
  return { title: personById(personId)?.data.name ?? "" };
}

export default async function ProfilePage({ params }: PageProps<"/[lang]/player/people/[personId]">) {
  const { t, locale } = await getI18n(params);
  const { personId } = await params;
  const person = personById(personId);
  if (!person) notFound();
  const together = person.kind === "player" && personId !== ME ? matchesWith(personId) : [];

  return (
    <div className="page stack-xl">
      <p>
        <Link href={`/${locale}/player/people`}>{t("social.back")}</Link>
      </p>
      <section className="panel stack profile-head" aria-labelledby="profile-name">
        <div className="row" style={{ gap: "var(--s4)", alignItems: "center" }}>
          <Avatar id={personId} size="lg" />
          <div className="stack-sm" style={{ minWidth: 0 }}>
            <p className="label muted">{person.kind === "coach" ? t("social.coach") : t("social.player")}</p>
            <h1 id="profile-name" className="display" style={{ fontSize: "clamp(1.9rem, 6vw, 2.6rem)" }}>
              {personId === ME ? `${person.data.name} (${t("book.you")})` : person.data.name}
            </h1>
            <FollowCounts id={personId} />
          </div>
        </div>
        <dl className="kv">
          {person.kind === "player" ? (
            <>
              <dt>{t("common.rating")}</dt>
              <dd>
                {formatRating(person.data.rating, locale)} · {t(`levels.${levelOf(person.data.rating)}`)}
              </dd>
              <dt>{t("social.side")}</dt>
              <dd>{t(`sides.${person.data.side}`)}</dd>
              <dt>{t("social.plays")}</dt>
              <dd>{person.data.homeVenueIds.map((v) => venueById(v)?.name).join(", ")}</dd>
            </>
          ) : (
            <>
              <dt>{t("social.specialities")}</dt>
              <dd>{person.data.specialities.map((s) => t(`skills.${s}`)).join(", ")}</dd>
              <dt>{t("social.teaches")}</dt>
              <dd>{person.data.venueIds.map((v) => venueById(v)?.name).join(", ")}</dd>
            </>
          )}
        </dl>
        <div className="row">
          <FollowButton id={personId} small={false} />
          {person.kind === "coach" ? (
            <Link href={`/${locale}/player/academy/classes?coach=${personId}`} className="btn btn-ghost">
              {t("social.seeClasses")}
            </Link>
          ) : null}
        </div>
      </section>

      <section className="panel stack" aria-labelledby="profile-upcoming">
        <h2 id="profile-upcoming" className="h2">
          {t("social.upcoming")}
        </h2>
        <FollowingFeed ids={[personId]} limit={8} emptyAction={false} />
      </section>

      {together.length ? (
        <section className="panel stack" aria-labelledby="profile-together">
          <h2 id="profile-together" className="h2">
            {t("social.together")}
          </h2>
          <ul className="list">
            {together.map((m) => {
              const v = venueById(m.venueId)!;
              const sameTeam = (m.teamA.includes(ME) && m.teamA.includes(personId)) || (m.teamB.includes(ME) && m.teamB.includes(personId));
              const w = m.sets ? matchWinner(m.sets.map(([a, b]) => ({ a, b }))) : null;
              const iWon = w ? (w === "a") === m.teamA.includes(ME) : null;
              return (
                <li key={m.id} className="row-between">
                  <div>
                    <p>
                      {sameTeam ? t("social.asPartner") : t("social.asOpponent")}
                      {m.sets ? ` · ${m.sets.map((s) => `${s[0]}-${s[1]}`).join(", ")}` : ""}
                    </p>
                    <p className="small muted">
                      {formatDay(m.start, v.timezone, locale)} · {v.name}
                    </p>
                  </div>
                  {iWon !== null ? <span className={`tag ${iWon ? "tag-solid" : ""}`}>{iWon ? t("match.won") : t("match.lost")}</span> : null}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
