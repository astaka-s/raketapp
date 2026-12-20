"use client";

import Link from "next/link";
import { useState } from "react";
import { useMyArea } from "@/lib/store";
import { useI18n } from "@/i18n/client";
import {
  ME,
  courtById,
  nextDays,
  openMatches,
  playerById,
  venueById,
  venues,
  type OpenMatch,
} from "@/lib/data";
import { formatDay, formatIdr, formatRating, formatTime, formatTzName, initials } from "@/lib/format";
import { findAutoMatch, type AutoMatchResult, type TimeWindow } from "@/lib/rules";
import { addScheduleItem, bookingCode } from "@/lib/store";
import { EmptyState, LoadingLine } from "./states";
import { PlayerAvatar } from "./profile-photo";
import { DateStrip } from "./date-strip";
import { PhotoCover } from "./entity-photos";
import { PersonLink } from "./social";
import { HostedByOthers } from "./host-mabar";

const WINDOWS: TimeWindow[] = ["morning", "afternoon", "evening"];

export function AutoMatch() {
  const { t, locale } = useI18n();
  const me = playerById(ME)!;
  const days = nextDays(14);
  const { venueIds: nearIds } = useMyArea();
  const [picked, setVenueIds] = useState<string[]>(me.homeVenueIds);
  // Only venues inside the player's area count, even if picked before the area changed.
  const venueIds = picked.filter((id) => nearIds.includes(id));
  const [date, setDate] = useState(days[0]);
  const [timeWindow, setTimeWindow] = useState<TimeWindow>("evening");
  const [state, setState] = useState<
    { kind: "idle" } | { kind: "searching" } | { kind: "found"; result: AutoMatchResult } | { kind: "none"; reason: string } | { kind: "joined"; code: string }
  >({ kind: "idle" });
  const [formError, setFormError] = useState("");

  const toggleVenue = (id: string) =>
    setVenueIds((cur) => (cur.includes(id) ? cur.filter((v) => v !== id) : [...cur, id]));

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    if (venueIds.length === 0) {
      setFormError(t("match.pickVenue"));
      return;
    }
    setFormError("");
    setState({ kind: "searching" });
    // A short delay so the search reads as the network round trip it will be.
    globalThis.setTimeout(() => {
      const res = findAutoMatch(me, venueIds, date, timeWindow);
      if ("error" in res) setState({ kind: "none", reason: res.error });
      else setState({ kind: "found", result: res });
    }, 1100);
  };

  const confirm = (r: AutoMatchResult) => {
    const code = bookingCode();
    const all = [...r.pairing.teamA, ...r.pairing.teamB];
    addScheduleItem({
      id: `am-${code}`,
      kind: "match",
      title: all.map((p) => p.name).join(", "),
      venueId: r.venue.id,
      courtId: r.courtId,
      start: r.start,
      end: r.end,
      amount: r.shares[0],
      code,
    });
    setState({ kind: "joined", code });
  };

  return (
    <section className="panel stack-lg" aria-labelledby="auto-heading">
      <div className="stack-sm">
        <h2 id="auto-heading" className="h2">
          {t("match.autoTitle")}
        </h2>
        <p className="muted">
          {t("match.autoIntro", { rating: formatRating(me.rating, locale) })}
        </p>
      </div>
      <form className="stack" onSubmit={search} noValidate>
        <fieldset className="stack-sm">
          <legend>{t("match.venues")}</legend>
          {nearIds.length === 0 ? (
            <p className="muted">
              {t("account.noAreaBody")}{" "}
              <Link href={`/${locale}/player/account`}>{t("account.changeLocation")}</Link>
            </p>
          ) : (
            <>
              <div className="chips">
                {nearIds.map((id) => venues.find((v) => v.id === id)!).map((v) => (
                  <button key={v.id} type="button" className="chip" aria-pressed={venueIds.includes(v.id)} onClick={() => toggleVenue(v.id)}>
                    {v.name}
                  </button>
                ))}
              </div>
            </>
          )}
          {formError ? (
            <p className="error-text" role="alert">
              {formError}
            </p>
          ) : null}
        </fieldset>
        <fieldset className="stack-sm">
          <legend>{t("book.date")}</legend>
          <DateStrip days={days} value={date} onChange={setDate} label={t("book.date")} />
        </fieldset>
        <fieldset className="stack-sm">
          <legend>{t("match.window")}</legend>
          <div className="segmented segmented-full">
            {WINDOWS.map((w) => (
              <button key={w} type="button" aria-pressed={w === timeWindow} aria-label={t(`match.windows.${w}`)} onClick={() => setTimeWindow(w)}>
                {t(`match.windowName.${w}`)}
                <span className="seg-sub">{t(`match.windowHours.${w}`)}</span>
              </button>
            ))}
          </div>
        </fieldset>
        <div>
          <button type="submit" className="btn btn-primary" disabled={state.kind === "searching" || nearIds.length === 0}>
            {t("match.findPlayers")}
          </button>
        </div>
      </form>

      <div aria-live="polite">
        {state.kind === "searching" ? <LoadingLine text={t("match.searching")} /> : null}
        {state.kind === "none" ? (
          <EmptyState
            title={t(`match.none.${state.reason}.title`)}
            body={t(`match.none.${state.reason}.body`)}
          />
        ) : null}
        {state.kind === "joined" ? (
          <div className="notice" role="status">
            <p className="h3">{t("match.joinedTitle", { code: state.code })}</p>
            <p>{t("match.joinedBody")}</p>
          </div>
        ) : null}
        {state.kind === "found" ? <FoundMatch result={state.result} onConfirm={confirm} /> : null}
      </div>
    </section>
  );
}

function FoundMatch({ result, onConfirm }: { result: AutoMatchResult; onConfirm: (r: AutoMatchResult) => void }) {
  const { t, locale } = useI18n();
  const { pairing, venue } = result;
  const avg = (team: typeof pairing.teamA) => (team[0].rating + team[1].rating) / 2;
  const court = courtById(result.courtId);

  const team = (label: string, members: typeof pairing.teamA) => (
    <div className="stack-sm" style={{ flex: "1 1 200px" }}>
      <p className="label on-court-2">{label}</p>
      <p className="big-num" style={{ fontSize: "3.2rem" }}>
        {formatRating(avg(members), locale)}
      </p>
      <ul className="stack-sm">
        {members.map((p) => (
          <li key={p.id} className="row">
            {p.id === ME ? (
              <PlayerAvatar name={p.name} size="sm" onCourt />
            ) : (
              <span className="avatar" data-on-court="true" aria-hidden="true">
                {initials(p.name)}
              </span>
            )}
            <span>
              {p.id === ME ? t("book.you") : p.name} · {formatRating(p.rating, locale)} · {t(`sides.${p.side}`)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <div className="stack">
      <div className="court stack">
        <p className="label on-court-2">
          {result.widened ? t("match.widened") : t("match.withinRange")}
        </p>
        <div className="row" style={{ alignItems: "flex-start", gap: "var(--s6)" }}>
          {team(t("match.teamA"), pairing.teamA)}
          <div style={{ alignSelf: "stretch", borderLeft: "2px solid rgb(255 255 255 / 0.5)" }} aria-hidden="true" />
          {team(t("match.teamB"), pairing.teamB)}
        </div>
        <hr className="service-line" />
        <p>
          {t("match.balanceNote", { diff: formatRating(pairing.diff, locale) })}
        </p>
      </div>
      <dl className="kv">
        <dt>{t("book.when")}</dt>
        <dd>
          {formatDay(result.start, venue.timezone, locale)}, {formatTime(result.start, venue.timezone, locale)}–
          {formatTime(result.end, venue.timezone, locale)} {formatTzName(venue.timezone, locale)}
        </dd>
        <dt>{t("match.where")}</dt>
        <dd>
          {venue.name}, {t("common.court")} {court?.name}
        </dd>
        <dt>{t("match.yourShare")}</dt>
        <dd className="total">{formatIdr(result.shares[0], locale)}</dd>
      </dl>
      <p className="hint">{t("match.confirmHint", { total: formatIdr(result.price, locale) })}</p>
      <div>
        <button type="button" className="btn btn-secondary" onClick={() => onConfirm(result)}>
          {t("match.confirmJoin")}
        </button>
      </div>
    </div>
  );
}

export function OpenMatchList() {
  const { t, locale } = useI18n();
  const me = playerById(ME)!;
  const { venueIds: nearIds } = useMyArea();
  const [showAll, setShowAll] = useState(false);
  const [requested, setRequested] = useState<string[]>([]);
  const [joined, setJoined] = useState<string[]>([]);
  const inRange = (m: OpenMatch) => me.rating >= m.ratingMin && me.rating <= m.ratingMax;
  const list = openMatches.filter((m) => nearIds.includes(m.venueId) && (showAll || inRange(m)));

  return (
    <section className="panel stack" aria-labelledby="open-heading">
      <div className="row-between">
        <h2 id="open-heading" className="h2">
          {t("match.openTitle")}
        </h2>
        <label className="row small" htmlFor="show-all" style={{ minHeight: 44 }}>
          <input id="show-all" type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />
          {t("match.showOutside")}
        </label>
      </div>
      <HostedByOthers />
      {nearIds.length === 0 ? (
        <EmptyState
          title={t("account.noAreaTitle")}
          body={t("account.noAreaBody")}
          action={
            <Link href={`/${locale}/player/account`} className="btn btn-ghost btn-small">
              {t("account.changeLocation")}
            </Link>
          }
        />
      ) : list.length === 0 ? (
        <EmptyState
          title={t("match.noOpenTitle")}
          body={t("match.noOpenBody")}
          action={
            <button type="button" className="btn btn-ghost btn-small" onClick={() => setShowAll(true)}>
              {t("match.showOutside")}
            </button>
          }
        />
      ) : (
        <ul className="list">
          {list.map((m) => {
            const v = venueById(m.venueId)!;
            const fits = inRange(m);
            const spots = 4 - m.playerIds.length;
            const isJoined = joined.includes(m.id);
            const isRequested = requested.includes(m.id);
            return (
              <li key={m.id} className="stack-sm">
                <PhotoCover kind="mabar" refId={m.id} alt={`${t("nav.player.match")} ${v.name}`} />
                <div className="row-between">
                  <div>
                    <p className="label muted">
                      {t(`match.type.${m.type}`)} · {formatRating(m.ratingMin, locale)}–{formatRating(m.ratingMax, locale)}
                    </p>
                    <p className="h3">
                      {formatDay(m.start, v.timezone, locale)}, {formatTime(m.start, v.timezone, locale)} · {v.name}
                    </p>
                    <p className="muted small">
                      {m.playerIds.map((id, i) => (
                        <span key={id}>
                          {i ? ", " : ""}
                          <PersonLink id={id} /> {formatRating(playerById(id)!.rating, locale)}
                        </span>
                      ))}
                    </p>
                  </div>
                  <div className="stack-sm" style={{ textAlign: "right" }}>
                    <p className="num">{formatIdr(m.pricePerPlayer, locale)}</p>
                    <p className="small">{t("match.spotsLeft", { n: spots })}</p>
                  </div>
                </div>
                <div className="row">
                  {!fits ? <span className="tag tag-danger">{t("match.outsideRange")}</span> : null}
                  {isJoined ? (
                    <span className="tag tag-solid">{t("match.joined")}</span>
                  ) : isRequested ? (
                    <span className="tag tag-court">{t("match.requestSent")}</span>
                  ) : fits ? (
                    <button type="button" className="btn btn-secondary btn-small" onClick={() => {
                        const code = bookingCode();
                        addScheduleItem({
                          id: `om-${m.id}-${code}`,
                          kind: "match",
                          title: [...m.playerIds.map((id) => playerById(id)?.name ?? ""), me.name].join(", "),
                          venueId: m.venueId,
                          courtId: m.courtId,
                          start: m.start,
                          end: new Date(new Date(m.start).getTime() + m.minutes * 60_000).toISOString(),
                          amount: m.pricePerPlayer,
                          code,
                        });
                        setJoined((c) => [...c, m.id]);
                      }}>
                      {t("match.join")}
                    </button>
                  ) : (
                    <button type="button" className="btn btn-ghost btn-small" onClick={() => setRequested((c) => [...c, m.id])}>
                      {t("match.askHost")}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
