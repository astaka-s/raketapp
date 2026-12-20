"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useI18n } from "@/i18n/client";
import { ME, venueById } from "@/lib/data";
import { formatDay, formatRating, formatTime, initials } from "@/lib/format";
import { levelOf } from "@/lib/rules";
import { allPeople, followersOf, followingOf, isFollowing, personById, suggestions, upcomingActivity } from "@/lib/social";
import { setFollow, useFollows, useTournaments } from "@/lib/store";
import { PlayerAvatar } from "./profile-photo";
import { EmptyState } from "./states";

/** A name that opens the person's profile. */
export function PersonLink({ id, children }: { id: string; children?: ReactNode }) {
  const { locale } = useI18n();
  const person = personById(id);
  if (!person) return <>{children ?? id}</>;
  return (
    <Link className="person-link" href={`/${locale}/player/people/${id}`}>
      {children ?? person.data.name}
    </Link>
  );
}

export function FollowButton({ id, small = true }: { id: string; small?: boolean }) {
  const { t } = useI18n();
  const edges = useFollows();
  const person = personById(id);
  if (!person || id === ME) return null;
  const on = isFollowing(ME, id, edges);
  const followsMe = isFollowing(id, ME, edges);
  return (
    <button
      type="button"
      className={`btn ${on ? "btn-ghost" : "btn-secondary"} ${small ? "btn-small" : ""}`}
      aria-pressed={on}
      aria-label={on ? t("social.unfollowName", { name: person.data.name }) : t("social.followName", { name: person.data.name })}
      onClick={() => setFollow(ME, id, !on)}
    >
      {on ? t("social.following") : followsMe ? t("social.followBack") : t("social.follow")}
    </button>
  );
}

export function Avatar({ id, size = "md" }: { id: string; size?: "sm" | "md" | "lg" }) {
  const person = personById(id);
  const name = person?.data.name ?? id;
  if (id === ME) return <PlayerAvatar name={name} size={size} />;
  return (
    <span className={`avatar avatar-${size}`} aria-hidden="true">
      {initials(name)}
    </span>
  );
}

function PersonRow({ id, note }: { id: string; note?: string }) {
  const { t, locale } = useI18n();
  const person = personById(id);
  if (!person) return null;
  const detail =
    person.kind === "player"
      ? `${t("common.rating")} ${formatRating(person.data.rating, locale)} · ${t(`levels.${levelOf(person.data.rating)}`)}`
      : `${t("social.coach")} · ${person.data.venueIds.map((v) => venueById(v)?.name).join(", ")}`;
  return (
    <li className="row-between person-row">
      <div className="row" style={{ gap: "var(--s3)", minWidth: 0 }}>
        <Avatar id={id} />
        <div style={{ minWidth: 0 }}>
          <p className="h3">
            <PersonLink id={id} />
          </p>
          <p className="small muted">
            {detail}
            {note ? ` · ${note}` : ""}
          </p>
        </div>
      </div>
      <FollowButton id={id} />
    </li>
  );
}

/* ---------- People page: find, following, followers ---------- */

type Tab = "find" | "following" | "followers";

export function PeopleHub() {
  const { t } = useI18n();
  const edges = useFollows();
  const [tab, setTab] = useState<Tab>("find");
  const [query, setQuery] = useState("");
  const following = followingOf(ME, edges);
  const followers = followersOf(ME, edges);
  const q = query.trim().toLowerCase();
  const results = q ? allPeople().filter((p) => p.data.id !== ME && p.data.name.toLowerCase().includes(q)) : [];
  const suggested = suggestions(edges);

  return (
    <div className="stack-lg">
      <div className="segmented segmented-full" role="group" aria-label={t("social.tabsLabel")}>
        {(["find", "following", "followers"] as const).map((k) => (
          <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)}>
            {t(`social.tab.${k}`, { n: k === "following" ? following.length : followers.length })}
          </button>
        ))}
      </div>

      {tab === "find" ? (
        <section className="panel stack" aria-labelledby="find-heading">
          <h2 id="find-heading" className="h2">
            {t("social.findTitle")}
          </h2>
          <div className="field">
            <label htmlFor="people-q">{t("social.search")}</label>
            <input id="people-q" type="search" className="input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("social.searchPlaceholder")} />
          </div>
          {q ? (
            results.length ? (
              <ul className="list">
                {results.map((p) => (
                  <PersonRow key={p.data.id} id={p.data.id} />
                ))}
              </ul>
            ) : (
              <p className="small muted" role="status">
                {t("social.noResults", { q: query.trim() })}
              </p>
            )
          ) : (
            <>
              <h3 className="h3">{t("social.suggested")}</h3>
              <ul className="list">
                {suggested.map((s) => (
                  <PersonRow key={s.id} id={s.id} note={t(`social.reason.${s.reason}`)} />
                ))}
              </ul>
            </>
          )}
        </section>
      ) : (
        <section className="panel stack" aria-labelledby="list-heading">
          <h2 id="list-heading" className="h2">
            {t(`social.tab.${tab}`, { n: tab === "following" ? following.length : followers.length })}
          </h2>
          {(tab === "following" ? following : followers).length === 0 ? (
            <EmptyState title={t(`social.empty.${tab}.title`)} body={t(`social.empty.${tab}.body`)} />
          ) : (
            <ul className="list">
              {(tab === "following" ? following : followers).map((id) => (
                <PersonRow key={id} id={id} note={tab === "following" && isFollowing(id, ME, edges) ? t("social.followsYou") : undefined} />
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

/* ---------- Feed: what people you follow have coming up ---------- */

export function FollowingFeed({ ids, limit = 5, emptyAction = true }: { ids?: string[]; limit?: number; emptyAction?: boolean }) {
  const { t, locale } = useI18n();
  const edges = useFollows();
  const tournaments = useTournaments();
  const who = ids ?? followingOf(ME, edges);
  const items = upcomingActivity(who, tournaments).slice(0, limit);
  if (items.length === 0) {
    return (
      <EmptyState
        title={t("social.feedEmptyTitle")}
        body={t("social.feedEmptyBody")}
        action={
          emptyAction ? (
            <Link href={`/${locale}/player/people`} className="btn btn-ghost btn-small">
              {t("social.findPeople")}
            </Link>
          ) : undefined
        }
      />
    );
  }
  return (
    <ul className="list">
      {items.map((a) => {
        const v = venueById(a.venueId)!;
        const name = personById(a.who)?.data.name ?? a.who;
        return (
          <li key={a.key} className="row-between feed-row">
            <div className="row" style={{ gap: "var(--s3)", minWidth: 0 }}>
              <Avatar id={a.who} size="sm" />
              <div style={{ minWidth: 0 }}>
                <p>
                  <PersonLink id={a.who}>{name}</PersonLink> {t(`social.activity.${a.kind}`, { name: a.name ?? "" })}
                </p>
                <p className="small muted">
                  {a.kind === "competition"
                    ? formatDay(`${a.start.slice(0, 10)}T05:00:00Z`, v.timezone, locale)
                    : `${formatDay(a.start, v.timezone, locale)}, ${formatTime(a.start, v.timezone, locale)}`}{" "}
                  · {v.name}
                </p>
              </div>
            </div>
            <Link href={`/${locale}${a.href}`} className="btn btn-ghost btn-small">
              {t("social.see")}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Follower and following counts for a profile. */
export function FollowCounts({ id }: { id: string }) {
  const { t } = useI18n();
  const edges = useFollows();
  return (
    <p className="small">
      <strong className="num">{followersOf(id, edges).length}</strong> {t("social.followersWord")} ·{" "}
      <strong className="num">{followingOf(id, edges).length}</strong> {t("social.followingWord")}
      {id !== ME && isFollowing(id, ME, edges) ? <span className="tag" style={{ marginLeft: "var(--s2)" }}>{t("social.followsYou")}</span> : null}
    </p>
  );
}
