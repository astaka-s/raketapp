"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { ME, PROTOTYPE_NOW, coachById, courtById, playerById, venueById, type Clinic } from "@/lib/data";
import { formatDay, formatIdr, formatTime, formatTzName } from "@/lib/format";
import { levelOf, priceOfClinic, shareBp } from "@/lib/rules";
import { addScheduleItem, bookingCode, joinClinic, useClinics, useMyArea, usePaymentPolicy } from "@/lib/store";
import { AreaNote } from "./area-note";
import { Dialog } from "./dialog";
import { tierLabel } from "./policy-text";
import { EmptyState } from "./states";
import { PAY_METHODS } from "./venue-booking";

/** Players find coaching clinics a coach has already booked, and join while seats are left. */
export function ClinicFinder() {
  const { t, locale } = useI18n();
  const params = useSearchParams();
  const fromLink = params.get("clinic");
  const coachFilter = params.get("coach");
  const { venueIds: nearIds } = useMyArea();
  const myLevel = levelOf(playerById(ME)!.rating);
  const all = useClinics().filter((c) => c.end > PROTOTYPE_NOW);
  const [venueId, setVenueId] = useState("all");
  const [mineOnly, setMineOnly] = useState(false);
  const [openOnly, setOpenOnly] = useState(false);
  const [joining, setJoining] = useState<Clinic | null>(null);
  const [notice, setNotice] = useState("");

  const shown = all.filter(
    (c) =>
      c.id === fromLink ||
      (nearIds.includes(c.venueId) &&
        (venueId === "all" || c.venueId === venueId) &&
        (!coachFilter || c.coachId === coachFilter) &&
        (!mineOnly || !c.level || c.level === myLevel) &&
        (!openOnly || c.joined.length < c.seats)),
  );
  // A clinic shared by link goes first so the player finds it straight away.
  shown.sort((a, b) => Number(b.id === fromLink) - Number(a.id === fromLink));

  return (
    <div className="stack-lg">
      {coachFilter && coachById(coachFilter) ? (
        <p className="row">
          <span className="tag tag-solid">{t("playerAcademy.coachFilter", { coach: coachById(coachFilter)!.name })}</span>
          <Link href={`/${locale}/player/academy/clinics`} className="small">
            {t("playerAcademy.allCoaches")}
          </Link>
        </p>
      ) : null}
      <div className="stack">
        <div className="chips" role="group" aria-label={t("clinic.filterVenue")}>
          {["all", ...nearIds].map((id) => (
            <button key={id} type="button" className="chip" aria-pressed={venueId === id} onClick={() => setVenueId(id)}>
              {id === "all" ? t("clinic.allVenues") : `${venueById(id)?.name}, ${venueById(id)?.area.split(",")[0]}`}
            </button>
          ))}
        </div>
        <div className="chips">
          <button type="button" className="chip" aria-pressed={mineOnly} onClick={() => setMineOnly((v) => !v)}>
            {t("clinic.levelMine", { level: t(`levels.${myLevel}`) })}
          </button>
          <button type="button" className="chip" aria-pressed={openOnly} onClick={() => setOpenOnly((v) => !v)}>
            {t("clinic.openOnly")}
          </button>
        </div>
        <AreaNote />
      </div>

      {notice ? (
        <p className="notice" role="status">
          {notice}{" "}
          <Link href={`/${locale}/player/schedule`}>{t("clinic.openSchedule")}</Link>
        </p>
      ) : null}

      {shown.length === 0 ? (
        nearIds.length === 0 ? (
          <EmptyState
            title={t("account.noAreaTitle")}
            body={t("account.noAreaBody")}
            action={
              <Link href={`/${locale}/player/account`} className="btn btn-ghost btn-small">
                {t("account.changeLocation")}
              </Link>
            }
          />
        ) : (
          <EmptyState
            title={t("clinic.emptyTitle")}
            body={t("clinic.emptyBody")}
            action={
              <button
                type="button"
                className="btn btn-ghost btn-small"
                onClick={() => {
                  setVenueId("all");
                  setMineOnly(false);
                  setOpenOnly(false);
                }}
              >
                {t("clinic.clearFilters")}
              </button>
            }
          />
        )
      ) : (
        <ul className="list clinic-list">
          {shown.map((c) => (
            <ClinicRow key={c.id} clinic={c} fromLink={c.id === fromLink} onJoin={() => setJoining(c)} />
          ))}
        </ul>
      )}

      <Dialog open={joining !== null} onClose={() => setJoining(null)} title={t("clinic.joinTitle")}>
        {joining ? (
          <JoinForm
            clinic={joining}
            onJoined={(coachName) => {
              setJoining(null);
              setNotice(t("clinic.joinedNotice", { coach: coachName }));
            }}
          />
        ) : null}
      </Dialog>
    </div>
  );
}

function ClinicRow({ clinic: c, fromLink, onJoin }: { clinic: Clinic; fromLink: boolean; onJoin: () => void }) {
  const { t, locale } = useI18n();
  const venue = venueById(c.venueId)!;
  const coach = coachById(c.coachId)!;
  const price = priceOfClinic(c)!;
  const full = c.joined.length >= c.seats;
  const iAmIn = c.joined.includes(ME);
  return (
    <li className="clinic-row">
      <div className="stack-sm">
        <p className="row" style={{ gap: "var(--s2)" }}>
          <span className="tag">{c.level ? t("clinic.forLevel", { level: t(`levels.${c.level}`) }) : t("clinic.anyLevel")}</span>
          {fromLink ? <span className="tag tag-court">{t("clinic.fromLink")}</span> : null}
        </p>
        <h3 className="h3">{t("clinic.headline", { skill: t(`skills.${c.focus}`), coach: coach.name })}</h3>
        <p className="small muted">
          {formatDay(c.start, venue.timezone, locale)}, {formatTime(c.start, venue.timezone, locale)}–
          {formatTime(c.end, venue.timezone, locale)} {formatTzName(venue.timezone, locale)} · {venue.name} ·{" "}
          {t("common.court")} {courtById(c.courtId)?.name}
        </p>
        <div className="seats" aria-label={t("clinic.seats", { joined: c.joined.length, seats: c.seats })}>
          <div className="bar" aria-hidden="true">
            <span style={{ width: `${(Math.min(c.joined.length, c.seats) / c.seats) * 100}%` }} />
          </div>
          <span className="small">{t("clinic.seats", { joined: c.joined.length, seats: c.seats })}</span>
        </div>
      </div>
      <div className="clinic-action">
        <p>
          <span className="num" style={{ fontSize: "1.2rem" }}>
            {formatIdr(price.perPlayer, locale)}
          </span>{" "}
          <span className="small muted">{t("clinic.perPlayer")}</span>
        </p>
        {iAmIn ? (
          <span className="tag tag-solid">{t("clinic.joined")}</span>
        ) : (
          <button type="button" className="btn btn-secondary btn-small" disabled={full} onClick={onJoin}>
            {full ? t("clinic.full") : t("clinic.join")}
          </button>
        )}
      </div>
    </li>
  );
}

function JoinForm({ clinic: c, onJoined }: { clinic: Clinic; onJoined: (coachName: string) => void }) {
  const { t, locale } = useI18n();
  const venue = venueById(c.venueId)!;
  const coach = coachById(c.coachId)!;
  const price = priceOfClinic(c)!;
  const policy = usePaymentPolicy(c.venueId);
  const tiers = policy.cancellationTiers;
  const [method, setMethod] = useState<(typeof PAY_METHODS)[number]>("qris");
  const [error, setError] = useState("");
  // Seats are re-checked at payment; the real API takes the seat in the same transaction.
  const live = useClinics().find((x) => x.id === c.id) ?? c;

  return (
    <div className="stack">
      <dl className="kv">
        <dt>{t("clinic.coach")}</dt>
        <dd>{coach.name}</dd>
        <dt>{t("book.when")}</dt>
        <dd>
          {formatDay(c.start, venue.timezone, locale)}, {formatTime(c.start, venue.timezone, locale)}–
          {formatTime(c.end, venue.timezone, locale)}
        </dd>
        <dt>{t("common.court")}</dt>
        <dd>{t("clinic.courtSet", { venue: venue.name, court: courtById(c.courtId)?.name ?? "" })}</dd>
        <dt>{t("clinic.players")}</dt>
        <dd>{t("clinic.seats", { joined: live.joined.length, seats: live.seats })}</dd>
        <dt>{t("book.price")}</dt>
        <dd className="total">{formatIdr(price.perPlayer, locale)}</dd>
      </dl>
      <div className="field">
        <label htmlFor="clinic-pay">{t("book.method")}</label>
        <select id="clinic-pay" className="select" value={method} onChange={(e) => setMethod(e.target.value as (typeof PAY_METHODS)[number])}>
          {PAY_METHODS.map((m) => (
            <option key={m} value={m}>
              {t(`payMethods.${m}`)}
            </option>
          ))}
        </select>
      </div>
      <div className="stack-sm">
        <h3 className="h3">{t("book.cancelPolicy")}</h3>
        <table className="table small">
          <caption className="sr-only">{t("book.cancelPolicy")}</caption>
          <tbody>
            {tiers.map((tier, i) => (
              <tr key={tier.hoursBefore}>
                <th scope="row">{tierLabel(t, tiers, i)}</th>
                <td className="right num">{formatIdr(shareBp(price.perPlayer, tier.refundBp, policy.rounding), locale)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {error ? (
        <p className="error-text" role="alert">
          {error}
        </p>
      ) : null}
      <button
        type="button"
        className="btn btn-primary"
        onClick={() => {
          if (live.joined.length >= live.seats) {
            setError(t("clinic.fullNow"));
            return;
          }
          joinClinic(c.id);
          addScheduleItem({
            id: `cl-${c.id}`,
            kind: "clinic",
            title: t("clinic.headline", { skill: t(`skills.${c.focus}`), coach: coach.name }),
            venueId: c.venueId,
            courtId: c.courtId,
            start: c.start,
            end: c.end,
            amount: price.perPlayer,
            code: bookingCode(),
            cancellationTiers: tiers,
          });
          onJoined(coach.name);
        }}
      >
        {t("clinic.payJoin", { amount: formatIdr(price.perPlayer, locale) })}
      </button>
      <p className="hint">{t("book.prototypePayment")}</p>
    </div>
  );
}
