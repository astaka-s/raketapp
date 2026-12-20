"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { ListingDetails, ListingFields, ListingSummary, TermsConsent, commitPhotos, emptyListing, listingInfo, useListingValidation, type ListingErrors } from "./listing-fields";
import { PhotoButton, PhotoCover } from "./entity-photos";
import { PersonLink } from "./social";
import { ME, PROTOTYPE_NOW, addMinutes, atLocal, courtById, nextDays, players, playerById, venueById } from "@/lib/data";
import { sparringPosts, sparringShare, teamRating, type SparringPost } from "@/lib/features";
import { formatDay, formatIdr, formatRating, formatTime } from "@/lib/format";
import { assignCourt, freeCourtCount } from "@/lib/rules";
import {
  addScheduleItem,
  addSparring,
  bookingCode,
  removeScheduleItem,
  removeSparring,
  takeSparring,
  useMyArea,
  useMySparring,
  usePaymentPolicy,
  useSparringTaken,
} from "@/lib/store";
import { DateStrip } from "./date-strip";
import { Dialog } from "./dialog";
import { EmptyState } from "./states";

const MINUTES = 90;

/** Sparring: a pair books a court and posts it; another pair takes the challenge. */
export function Sparring() {
  const { t, locale } = useI18n();
  const { venueIds: nearIds } = useMyArea();
  const mine = useMySparring();
  const taken = useSparringTaken();
  const [partner, setPartner] = useState("dimas");
  const [challenge, setChallenge] = useState<SparringPost | null>(null);
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  // The Start wizard links here with ?start=sparring to open the post form straight away.
  const [creatingState, setCreatingState] = useState(false);
  const creating = creatingState || params.get("start") === "sparring";
  const setCreating = (v: boolean) => {
    setCreatingState(v);
    if (!v && params.get("start")) router.replace(pathname, { scroll: false });
  };
  const [notice, setNotice] = useState("");
  const myTeam: [string, string] = [ME, partner];
  const myRating = teamRating(myTeam);
  const names = (ids: readonly string[]) => ids.map((id) => (id === ME ? t("book.you") : playerById(id)?.name)).join(" & ");

  const open = sparringPosts
    .filter((p) => p.start > PROTOTYPE_NOW && nearIds.includes(p.venueId) && !taken.some((x) => x.id === p.id))
    .filter((p) => !p.team.includes(partner))
    .sort((a, b) => Math.abs(teamRating(a.team) - myRating) - Math.abs(teamRating(b.team) - myRating));

  return (
    <section className="panel stack" aria-labelledby="sparring-heading">
      <div className="row-between">
        <div className="stack-sm">
          <h2 id="sparring-heading" className="h2">
            {t("sparring.title")}
          </h2>
          <p className="small muted">{t("sparring.intro")}</p>
        </div>
        <button type="button" className="btn btn-primary btn-small" onClick={() => setCreating(true)}>
          {t("sparring.post")}
        </button>
      </div>

      <div className="field" style={{ maxWidth: 360 }}>
        <label htmlFor="sp-partner">{t("sparring.partner")}</label>
        <select id="sp-partner" className="select" value={partner} onChange={(e) => setPartner(e.target.value)}>
          {players
            .filter((p) => p.id !== ME)
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {formatRating(p.rating, locale)}
              </option>
            ))}
        </select>
        <p className="hint">{t("sparring.teamRating", { rating: formatRating(myRating, locale) })}</p>
      </div>

      {notice ? (
        <p className="notice" role="status">
          {notice}
        </p>
      ) : null}

      {mine.length > 0 ? (
        <ul className="list">
          {mine.map((p) => {
            const v = venueById(p.venueId)!;
            return (
              <li key={p.id} className="row-between">
                <div className="stack-sm">
                  <PhotoCover kind="sparring" refId={p.id} alt={names(p.team)} />
                  <p className="label muted">{t("sparring.yourPost")}</p>
                  <p className="h3">{p.title ?? names(p.team)}</p>
                  <ListingSummary info={p} />
                  <p className="small muted">
                    {formatDay(p.start, v.timezone, locale)} {formatTime(p.start, v.timezone, locale)} · {v.name} ·{" "}
                    {t("common.court")} {courtById(p.courtId)?.name}
                  </p>
                </div>
                <div className="stack-sm" style={{ alignItems: "flex-end" }}>
                  <span className="tag">{t("sparring.waiting")}</span>
                  <PhotoButton kind="sparring" refId={p.id} label={names(p.team)} />
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    onClick={() => {
                      removeSparring(p.id);
                      removeScheduleItem(`spm-${p.id}`);
                    }}
                  >
                    {t("sparring.withdraw")}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}

      {open.length === 0 ? (
        <EmptyState title={t("sparring.emptyTitle")} body={t("sparring.emptyBody")} />
      ) : (
        <ul className="list sparring-list">
          {open.map((p) => {
            const v = venueById(p.venueId)!;
            const gap = teamRating(p.team) - myRating;
            return (
              <li key={p.id} className="row-between">
                <div className="stack-sm">
                  <PhotoCover kind="sparring" refId={p.id} alt={names(p.team)} />
                  {p.title ? <p className="h3">{p.title}</p> : null}
                  <p className={p.title ? undefined : "h3"}>
                    <PersonLink id={p.team[0]} /> & <PersonLink id={p.team[1]} />
                  </p>
                  <p className="small">
                    {t("sparring.theirRating", { rating: formatRating(teamRating(p.team), locale) })} ·{" "}
                    {gap === 0
                      ? t("sparring.even")
                      : gap > 0
                        ? t("sparring.stronger", { gap: formatRating(gap, locale) })
                        : t("sparring.weaker", { gap: formatRating(-gap, locale) })}
                  </p>
                  <p className="small muted">
                    {formatDay(p.start, v.timezone, locale)} {formatTime(p.start, v.timezone, locale)}–
                    {formatTime(p.end, v.timezone, locale)} · {v.name} · {t("common.court")} {courtById(p.courtId)?.name}
                  </p>
                  <ListingSummary info={p} />
                </div>
                <div className="stack-sm" style={{ alignItems: "flex-end" }}>
                  <p className="small">
                    {t("sparring.share", { amount: formatIdr(sparringShare(p.venueId, p.start, p.end), locale) })}
                  </p>
                  <button type="button" className="btn btn-secondary btn-small" onClick={() => setChallenge(p)}>
                    {t("sparring.accept")}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={challenge !== null} onClose={() => setChallenge(null)} title={t("sparring.acceptTitle")}>
        {challenge ? (
          <AcceptForm
            post={challenge}
            myTeam={myTeam}
            onDone={(msg) => {
              setChallenge(null);
              setNotice(msg);
            }}
          />
        ) : null}
      </Dialog>
      <Dialog open={creating} onClose={() => setCreating(false)} title={t("sparring.postTitle")}>
        {creating ? (
          <PostForm
            myTeam={myTeam}
            nearIds={nearIds}
            onDone={(msg) => {
              setCreating(false);
              setNotice(msg);
            }}
          />
        ) : null}
      </Dialog>
    </section>
  );
}

function AcceptForm({ post, myTeam, onDone }: { post: SparringPost; myTeam: [string, string]; onDone: (msg: string) => void }) {
  const { t, locale } = useI18n();
  const v = venueById(post.venueId)!;
  const policy = usePaymentPolicy(post.venueId);
  const share = sparringShare(post.venueId, post.start, post.end);
  const names = (ids: readonly string[]) => ids.map((id) => playerById(id)?.name).join(" & ");
  const [agreed, setAgreed] = useState(false);
  return (
    <div className="stack">
      {post.title ? <p className="h3">{post.title}</p> : null}
      <ListingDetails info={post} kind="sparring" refId={post.id} alt={post.title ?? names(post.team)} />
      <dl className="kv">
        <dt>{t("sparring.yourTeam")}</dt>
        <dd>{names(myTeam)}</dd>
        <dt>{t("sparring.opponents")}</dt>
        <dd>{names(post.team)}</dd>
        <dt>{t("book.when")}</dt>
        <dd>
          {formatDay(post.start, v.timezone, locale)}, {formatTime(post.start, v.timezone, locale)}–
          {formatTime(post.end, v.timezone, locale)}
        </dd>
        <dt>{t("common.court")}</dt>
        <dd>
          {v.name}, {t("common.court")} {courtById(post.courtId)?.name}
        </dd>
        <dt>{t("sparring.yourShare")}</dt>
        <dd className="total">{formatIdr(share, locale)}</dd>
      </dl>
      <p className="hint">{t("sparring.partnerPays")}</p>
      <TermsConsent terms={post.terms} checked={agreed} onChange={setAgreed} id={`agree-${post.id}`} />
      <button
        type="button"
        className="btn btn-primary"
        disabled={Boolean(post.terms) && !agreed}
        onClick={() => {
          takeSparring(post.id, myTeam[1]);
          addScheduleItem({
            id: `sp-${post.id}`,
            kind: "match",
            title: t("sparring.ticketTitle", { a: names(myTeam), b: names(post.team) }),
            venueId: post.venueId,
            courtId: post.courtId,
            start: post.start,
            end: post.end,
            amount: share,
            code: bookingCode(),
            cancellationTiers: policy.cancellationTiers,
          });
          onDone(t("sparring.accepted", { team: names(post.team) }));
        }}
      >
        {t("clinic.payJoin", { amount: formatIdr(share, locale) })}
      </button>
    </div>
  );
}

function PostForm({
  myTeam,
  nearIds,
  onDone,
}: {
  myTeam: [string, string];
  nearIds: string[];
  onDone: (msg: string) => void;
}) {
  const { t, locale } = useI18n();
  const days = nextDays(14);
  const [venueId, setVenueId] = useState(nearIds[0] ?? "a");
  const [date, setDate] = useState(days[0]);
  const [pickedHour, setHour] = useState(19);
  const [error, setError] = useState("");
  const [listing, setListing] = useState(emptyListing);
  const [listingErrors, setListingErrors] = useState<ListingErrors>({});
  const validateListing = useListingValidation();
  const venue = venueById(venueId)!;
  const policy = usePaymentPolicy(venueId);
  const hours: number[] = [];
  // Only start times that are still ahead and have a court free, as in reschedule.
  for (let h = venue.openHour; h + MINUTES / 60 <= venue.closeHour; h++) {
    const s = atLocal(date, h, venue.utcOffsetHours);
    if (s > PROTOTYPE_NOW && freeCourtCount(venueId, s, addMinutes(s, MINUTES)) > 0) hours.push(h);
  }
  const hour = hours.includes(pickedHour) ? pickedHour : (hours[0] ?? pickedHour);
  const start = atLocal(date, hour, venue.utcOffsetHours);
  const end = addMinutes(start, MINUTES);
  const share = sparringShare(venueId, start, end);

  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        const le = validateListing(listing, false);
        setListingErrors(le);
        if (Object.keys(le).length) {
          setError(t("listing.fixAbove"));
          return;
        }
        const court = assignCourt(venueId, start, end);
        if (!court) {
          setError(t("sparring.noCourt"));
          return;
        }
        const code = bookingCode();
        const id = `spm-${code}`;
        addSparring({ id: code, venueId, courtId: court.id, start, end, team: myTeam, ...listingInfo(listing, { role: "player", id: myTeam[0] }) });
        commitPhotos("sparring", code, listing);
        addScheduleItem({
          id,
          kind: "match",
          title: t("sparring.myTicket", { a: myTeam.map((x) => playerById(x)?.name).join(" & ") }),
          venueId,
          courtId: court.id,
          start,
          end,
          amount: share,
          code,
          cancellationTiers: policy.cancellationTiers,
        });
        onDone(t("sparring.posted", { court: court.name, venue: venue.name }));
      }}
    >
      <div className="field">
        <label htmlFor="sp-venue">{t("calendar.venue")}</label>
        <select id="sp-venue" className="select" value={venueId} onChange={(e) => setVenueId(e.target.value)}>
          {nearIds.map((id) => (
            <option key={id} value={id}>
              {venueById(id)?.name}
            </option>
          ))}
        </select>
      </div>
      <DateStrip days={days} value={date} onChange={setDate} label={t("book.date")} timeZone={venue.timezone} />
      <div className="field">
        <label htmlFor="sp-hour">{t("reschedule.time", { minutes: MINUTES })}</label>
        <select id="sp-hour" className="select" value={hour} onChange={(e) => setHour(Number(e.target.value))}>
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
      <ListingFields
        value={listing}
        onChange={setListing}
        errors={listingErrors}
        idPrefix="sp-listing"
        titleRequired={false}
        titlePlaceholder={t("listing.sparringTitlePlaceholder")}
      />
      <p className="small">{t("sparring.postRule", { amount: formatIdr(share, locale) })}</p>
      {error ? (
        <p className="error-text" role="alert">
          {error}
        </p>
      ) : null}
      {hours.length === 0 ? <p className="notice">{t("sparring.noCourtDay")}</p> : null}
      <button type="submit" className="btn btn-primary" disabled={hours.length === 0}>
        {t("sparring.postPay", { amount: formatIdr(share, locale) })}
      </button>
    </form>
  );
}
