"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { ME, OWNED_VENUE_IDS, PROTOTYPE_NOW, addMinutes, atLocal, coachById, COACH_ME, courtById, nextDays, playerById, venueById, venues, type Host } from "@/lib/data";
import { formatDay, formatIdr, formatRating, formatTime } from "@/lib/format";
import { assignCourt, courtPrice, freeCourtCount } from "@/lib/rules";
import {
  addHostedMabar,
  addScheduleItem,
  bookingCode,
  joinHostedMabar,
  removeHostedMabar,
  removeScheduleItem,
  useHostedMabar,
  useMabarJoins,
  useMyArea,
  usePaymentPolicy,
  type HostedMabar,
} from "@/lib/store";
import { DateStrip } from "./date-strip";
import { Dialog } from "./dialog";
import { PhotoButton, PhotoCover } from "./entity-photos";
import {
  ListingFields,
  ListingSummary,
  TermsConsent,
  commitPhotos,
  emptyListing,
  hostFor,
  listingInfo,
  useListingValidation,
  type ListingErrors,
  ListingDetails,
} from "./listing-fields";

const MINUTES = 90;
/** Same window as auto-match: players within 0,25 of the host. */
const RANGE = 25;
const RATING_STEPS = [0, 100, 150, 200, 250, 300, 350, 400, 450, 500];

/** A player host plays in their own mabar, so three spots are open; other hosts open all four. */
export const openSpots = (m: HostedMabar) => (m.host?.role === "player" || !m.host ? 3 : 4);

function venueChoicesFor(role: Host["role"], nearIds: string[]): string[] {
  if (role === "venue") return OWNED_VENUE_IDS;
  if (role === "coach") return coachById(COACH_ME)?.venueIds ?? [];
  if (role === "academy") return venues.map((v) => v.id);
  return nearIds;
}

/** Player's Mabar page: "Buka mabar" and the mabar they host. */
export function HostMabar() {
  const { t } = useI18n();
  const hosted = useHostedMabar().filter((m) => m.end > PROTOTYPE_NOW && (!m.host || m.host.role === "player"));
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  // The Start wizard links here with ?start=host to open the form straight away.
  const [openState, setOpenState] = useState(false);
  const open = openState || params.get("start") === "host";
  const setOpen = (v: boolean) => {
    setOpenState(v);
    if (!v && params.get("start")) router.replace(pathname, { scroll: false });
  };
  const [notice, setNotice] = useState("");

  return (
    <section className="panel stack" aria-labelledby="host-heading">
      <div className="row-between">
        <div className="stack-sm">
          <h2 id="host-heading" className="h2">
            {t("hostMabar.heading")}
          </h2>
          <p className="small muted">{t("hostMabar.intro")}</p>
        </div>
        <button type="button" className="btn btn-primary btn-small" onClick={() => setOpen(true)}>
          {t("hostMabar.open")}
        </button>
      </div>
      {notice ? (
        <p className="notice" role="status">
          {notice}
        </p>
      ) : null}
      {hosted.length ? <HostedList items={hosted} /> : <p className="small muted">{t("hostMabar.none")}</p>}
      <Dialog open={open} onClose={() => setOpen(false)} title={t("hostMabar.title")}>
        {open ? (
          <HostMabarForm
            role="player"
            onDone={(msg) => {
              setOpen(false);
              setNotice(msg);
            }}
          />
        ) : null}
      </Dialog>
    </section>
  );
}

/** The host's own mabar cards, with photos and cancel. */
export function HostedList({ items }: { items: HostedMabar[] }) {
  const { t, locale } = useI18n();
  const joins = useMabarJoins();
  return (
    <ul className="list">
      {items.map((m) => {
        const v = venueById(m.venueId)!;
        const title = m.title ?? t("hostMabar.cardTitle", { venue: v.name });
        const joined = joins.filter((j) => j.mabarId === m.id).length;
        return (
          <li key={m.id} className="stack-sm">
            <PhotoCover kind="mabar" refId={m.id} alt={title} />
            <div className="row-between">
              <div className="stack-sm">
                <p className="label muted">
                  {t(`match.type.${m.type}`)} · {formatRating(m.ratingMin, locale)}–{formatRating(m.ratingMax, locale)}
                </p>
                <p className="h3">{title}</p>
                <p className="small muted">
                  {formatDay(m.start, v.timezone, locale)}, {formatTime(m.start, v.timezone, locale)} · {v.name} · {t("common.court")}{" "}
                  {courtById(m.courtId)?.name} · {t("match.spotsLeft", { n: Math.max(0, openSpots(m) - joined) })}
                </p>
              </div>
              <p className="num">{formatIdr(m.pricePerPlayer, locale)}</p>
            </div>
            <ListingSummary info={{ ...m, host: undefined }} venueId={m.venueId} />
            <div className="row">
              <PhotoButton kind="mabar" refId={m.id} label={title} />
              <button
                type="button"
                className="btn btn-ghost btn-small"
                onClick={() => {
                  removeHostedMabar(m.id);
                  removeScheduleItem(`hm-${m.id}`);
                }}
              >
                {t("hostMabar.cancel")}
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Mabar hosted by coaches, the academy or venues, which players can join from the open list. */
export function HostedByOthers() {
  const { t, locale } = useI18n();
  const { venueIds: nearIds } = useMyArea();
  const joins = useMabarJoins();
  const list = useHostedMabar().filter((m) => m.end > PROTOTYPE_NOW && m.host && m.host.role !== "player" && nearIds.includes(m.venueId));
  const [joining, setJoining] = useState<HostedMabar | null>(null);
  if (list.length === 0) return null;
  return (
    <>
      <ul className="list">
        {list.map((m) => {
          const v = venueById(m.venueId)!;
          const title = m.title ?? t("hostMabar.cardTitle", { venue: v.name });
          const taken = joins.filter((j) => j.mabarId === m.id);
          const iAmIn = taken.some((j) => j.playerId === ME);
          const left = openSpots(m) - taken.length;
          return (
            <li key={m.id} className="stack-sm">
              <PhotoCover kind="mabar" refId={m.id} alt={title} />
              <div className="row-between">
                <div className="stack-sm">
                  <p className="label muted">
                    {t(`match.type.${m.type}`)} · {formatRating(m.ratingMin, locale)}–{formatRating(m.ratingMax, locale)}
                  </p>
                  <p className="h3">{title}</p>
                  <p className="small muted">
                    {formatDay(m.start, v.timezone, locale)}, {formatTime(m.start, v.timezone, locale)} · {v.name}
                  </p>
                </div>
                <div className="stack-sm" style={{ textAlign: "right" }}>
                  <p className="num">{formatIdr(m.pricePerPlayer, locale)}</p>
                  <p className="small">{t("match.spotsLeft", { n: Math.max(0, left) })}</p>
                </div>
              </div>
              <ListingSummary info={m} venueId={m.venueId} />
              <div className="row">
                {iAmIn ? (
                  <span className="tag tag-solid">{t("match.joined")}</span>
                ) : left > 0 ? (
                  <button type="button" className="btn btn-secondary btn-small" onClick={() => setJoining(m)}>
                    {t("match.join")}
                  </button>
                ) : (
                  <span className="tag">{t("clinic.full")}</span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <Dialog open={joining !== null} onClose={() => setJoining(null)} title={t("hostMabar.joinTitle")}>
        {joining ? <JoinHosted mabar={joining} onDone={() => setJoining(null)} /> : null}
      </Dialog>
    </>
  );
}

function JoinHosted({ mabar, onDone }: { mabar: HostedMabar; onDone: () => void }) {
  const { t, locale } = useI18n();
  const v = venueById(mabar.venueId)!;
  const policy = usePaymentPolicy(mabar.venueId);
  const [agreed, setAgreed] = useState(false);
  return (
    <div className="stack">
      <p className="h3">{mabar.title ?? t("hostMabar.cardTitle", { venue: v.name })}</p>
      <ListingDetails info={mabar} kind="mabar" refId={mabar.id} alt={mabar.title ?? t("hostMabar.cardTitle", { venue: v.name })} />
      <dl className="kv">
        <dt>{t("book.when")}</dt>
        <dd>
          {formatDay(mabar.start, v.timezone, locale)}, {formatTime(mabar.start, v.timezone, locale)}–{formatTime(mabar.end, v.timezone, locale)}
        </dd>
        <dt>{t("common.court")}</dt>
        <dd>
          {v.name}, {t("common.court")} {courtById(mabar.courtId)?.name}
        </dd>
        <dt>{t("match.yourShare")}</dt>
        <dd className="total">{formatIdr(mabar.pricePerPlayer, locale)}</dd>
      </dl>
      <TermsConsent terms={mabar.terms} checked={agreed} onChange={setAgreed} id="hm-agree" />
      <button
        type="button"
        className="btn btn-primary"
        disabled={Boolean(mabar.terms) && !agreed}
        onClick={() => {
          const code = bookingCode();
          joinHostedMabar(mabar.id, ME);
          addScheduleItem({
            id: `hj-${mabar.id}`,
            kind: "match",
            title: mabar.title ?? t("hostMabar.cardTitle", { venue: v.name }),
            venueId: mabar.venueId,
            courtId: mabar.courtId,
            start: mabar.start,
            end: mabar.end,
            amount: mabar.pricePerPlayer,
            code,
            cancellationTiers: policy.cancellationTiers,
          });
          onDone();
        }}
      >
        {t("clinic.payJoin", { amount: formatIdr(mabar.pricePerPlayer, locale) })}
      </button>
    </div>
  );
}

/** Book a court and list a mabar. Any role can host; a player host also plays and pays a share. */
export function HostMabarForm({ role, onDone }: { role: Host["role"]; onDone: (msg: string, id: string) => void }) {
  const { t, locale } = useI18n();
  const { venueIds: nearIds } = useMyArea();
  const me = playerById(ME)!;
  const days = nextDays(14);
  const choices = venueChoicesFor(role, nearIds);
  const [venueId, setVenueId] = useState(choices[0] ?? "a");
  const [date, setDate] = useState(days[0]);
  const [pickedHour, setHour] = useState(19);
  const [type, setType] = useState<"friendly" | "competitive">("friendly");
  const [listing, setListing] = useState(emptyListing());
  const [listingErrors, setListingErrors] = useState<ListingErrors>({});
  const validateListing = useListingValidation();
  const isPlayer = role === "player";
  const [rMin, setRMin] = useState(isPlayer ? Math.max(0, me.rating - RANGE) : 0);
  const [rMax, setRMax] = useState(isPlayer ? Math.min(500, me.rating + RANGE) : 500);
  const [priceText, setPriceText] = useState("");
  const [error, setError] = useState("");
  const venue = venueById(venueId)!;
  const policy = usePaymentPolicy(venueId);
  const hours: number[] = [];
  for (let h = venue.openHour; h + MINUTES / 60 <= venue.closeHour; h++) {
    const s = atLocal(date, h, venue.utcOffsetHours);
    if (s > PROTOTYPE_NOW && freeCourtCount(venueId, s, addMinutes(s, MINUTES)) > 0) hours.push(h);
  }
  const hour = hours.includes(pickedHour) ? pickedHour : (hours[0] ?? pickedHour);
  const start = atLocal(date, hour, venue.utcOffsetHours);
  const end = addMinutes(start, MINUTES);
  const court = courtPrice(venue, date, hour, MINUTES);
  // Four players share the court evenly by default; the host can charge more (e.g. balls, coaching) or less.
  const evenShare = Math.ceil(court / 4);
  const price = priceText === "" ? evenShare : Number(priceText);
  const shortfall = court - price * 4;
  // A player host pays their own seat plus anything the four seats don't cover.
  const playerPays = price + Math.max(0, shortfall);

  return (
    <form
      className="stack"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const le = validateListing(listing, role !== "player");
        setListingErrors(le);
        if (Object.keys(le).length) return setError(t("listing.fixAbove"));
        if (!Number.isInteger(price) || price < 0) return setError(t("hostMabar.errors.price"));
        if (rMin > rMax) return setError(t("cm.errors.rating"));
        const assigned = assignCourt(venueId, start, end);
        if (!assigned) return setError(t("sparring.noCourt"));
        const code = bookingCode();
        addHostedMabar({
          id: code,
          venueId,
          courtId: assigned.id,
          start,
          end,
          type,
          ratingMin: rMin,
          ratingMax: rMax,
          pricePerPlayer: price,
          ...listingInfo(listing, hostFor(role)),
        });
        commitPhotos("mabar", code, listing);
        if (isPlayer) {
          addScheduleItem({
            id: `hm-${code}`,
            kind: "match",
            title: listing.title.trim() || t("hostMabar.ticket"),
            venueId,
            courtId: assigned.id,
            start,
            end,
            amount: playerPays,
            code,
            cancellationTiers: policy.cancellationTiers,
          });
        }
        onDone(t(isPlayer ? "hostMabar.done" : "hostMabar.doneHost", { court: assigned.name, venue: venue.name }), code);
      }}
    >
      <div className="field">
        <label htmlFor="hm-venue">{t("calendar.venue")}</label>
        <select id="hm-venue" className="select" value={venueId} onChange={(e) => setVenueId(e.target.value)}>
          {choices.map((id) => (
            <option key={id} value={id}>
              {venueById(id)?.name}
            </option>
          ))}
        </select>
      </div>
      <fieldset className="stack-sm">
        <legend>{t("book.date")}</legend>
        <DateStrip days={days} value={date} onChange={setDate} label={t("book.date")} timeZone={venue.timezone} />
      </fieldset>
      <div className="field">
        <label htmlFor="hm-hour">{t("reschedule.time", { minutes: MINUTES })}</label>
        <select id="hm-hour" className="select" value={hour} onChange={(e) => setHour(Number(e.target.value))}>
          {hours.map((h) => {
            const s = atLocal(date, h, venue.utcOffsetHours);
            return (
              <option key={h} value={h}>
                {formatTime(s, venue.timezone, locale)}–{formatTime(addMinutes(s, MINUTES), venue.timezone, locale)}
              </option>
            );
          })}
        </select>
      </div>
      <fieldset className="stack-sm">
        <legend>{t("hostMabar.type")}</legend>
        <div className="chips">
          {(["friendly", "competitive"] as const).map((k) => (
            <button key={k} type="button" className="chip" aria-pressed={k === type} onClick={() => setType(k)}>
              {t(`match.type.${k}`)}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="hm-rmin">{t("cm.f.ratingMin")}</label>
          <select id="hm-rmin" className="select" value={rMin} onChange={(e) => setRMin(Number(e.target.value))}>
            {[...new Set([...RATING_STEPS, rMin])].sort((a, b) => a - b).map((r) => (
              <option key={r} value={r}>
                {formatRating(r, locale)}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="hm-rmax">{t("cm.f.ratingMax")}</label>
          <select id="hm-rmax" className="select" value={rMax} onChange={(e) => setRMax(Number(e.target.value))}>
            {[...new Set([...RATING_STEPS, rMax])].sort((a, b) => a - b).map((r) => (
              <option key={r} value={r}>
                {formatRating(r, locale)}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="hm-price">{t("hostMabar.price")}</label>
          <input
            id="hm-price"
            className="input num"
            inputMode="numeric"
            value={priceText}
            placeholder={String(evenShare)}
            onChange={(e) => setPriceText(e.target.value.replace(/\D/g, "").slice(0, 8))}
            aria-describedby="hm-price-hint"
          />
          <p id="hm-price-hint" className="hint">
            {t("hostMabar.priceHint", { court: formatIdr(court, locale), share: formatIdr(evenShare, locale) })}
          </p>
        </div>
      </div>
      {shortfall > 0 ? <p className="notice">{t("hostMabar.shortfall", { amount: formatIdr(shortfall, locale) })}</p> : null}

      <ListingFields value={listing} onChange={setListing} errors={listingErrors} idPrefix="hm-listing" titleRequired={role !== "player"} titlePlaceholder={t("listing.mabarTitlePlaceholder")} />

      <p className="small">
        {isPlayer
          ? t("hostMabar.rule", { min: formatRating(rMin, locale), max: formatRating(rMax, locale), amount: formatIdr(playerPays, locale) })
          : t("hostMabar.ruleHost", { court: formatIdr(court, locale) })}
      </p>
      {hours.length === 0 ? <p className="notice">{t("sparring.noCourtDay")}</p> : null}
      {error ? (
        <p className="error-text" role="alert">
          {error}
        </p>
      ) : null}
      <button type="submit" className="btn btn-primary" disabled={hours.length === 0}>
        {isPlayer ? t("hostMabar.pay", { amount: formatIdr(playerPays, locale) }) : t("hostMabar.payHost", { amount: formatIdr(court, locale) })}
      </button>
    </form>
  );
}
