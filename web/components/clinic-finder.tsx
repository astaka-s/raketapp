"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { FilterBar, FilterLinkChip, FilterReset, FilterSelect, FilterToggle } from "./filters";
import { ListingDetails, ListingSummary, TermsConsent } from "./listing-fields";
import { PhotoCover } from "./entity-photos";
import { ME, PROTOTYPE_NOW, coachById, courtById, playerById, venueById, type Clinic } from "@/lib/data";
import { formatDay, formatIdr, formatTime, formatTzName } from "@/lib/format";
import { levelOf, priceOfClinic, shareBp } from "@/lib/rules";
import { PASS_SESSION_CAP, passTopUp, sampleWaitlistCounts } from "@/lib/features";
import {
  activePass,
  addScheduleItem,
  bookingCode,
  joinClinic,
  joinWaitlist,
  leaveWaitlist,
  updatePass,
  useClinics,
  useMyArea,
  useMyPasses,
  usePaymentPolicy,
  useWaitlist,
} from "@/lib/store";
import { PassPanel } from "./passes";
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
      <FilterBar
        label={t("filters.label")}
        foot={
          <>
            {t(shown.length === 1 ? "filters.countOne" : "filters.count", { n: shown.length })} <AreaNote inline />
          </>
        }
      >
        {coachFilter && coachById(coachFilter) ? (
          <FilterLinkChip
            href={`/${locale}/player/academy/clinics`}
            label={coachById(coachFilter)!.name}
            removeLabel={t("filters.removeCoach", { coach: coachById(coachFilter)!.name })}
          />
        ) : null}
        <FilterSelect
          id="cl-venue"
          label={t("filters.venue")}
          value={venueId}
          defaultValue="all"
          onChange={setVenueId}
          options={[{ value: "all", label: t("filters.all") }, ...nearIds.map((id) => ({ value: id, label: venueById(id)?.name ?? id }))]}
        />
        <FilterToggle pressed={mineOnly} onChange={setMineOnly}>
          {t("clinic.levelMine", { level: t(`levels.${myLevel}`) })}
        </FilterToggle>
        <FilterToggle pressed={openOnly} onChange={setOpenOnly}>
          {t("clinic.openOnly")}
        </FilterToggle>
        <FilterReset
          active={venueId !== "all" || mineOnly || openOnly}
          onReset={() => {
            setVenueId("all");
            setMineOnly(false);
            setOpenOnly(false);
          }}
        />
      </FilterBar>

      <PassPanel />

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
  const waiting = useWaitlist().find((w) => w.id === `wl-${c.id}`);
  return (
    <li className="clinic-row">
      <div className="stack-sm">
        <PhotoCover kind="clinic" refId={c.id} alt={t("clinic.headline", { skill: t(`skills.${c.focus}`), coach: coach.name })} />
        <p className="row" style={{ gap: "var(--s2)" }}>
          <span className="tag">{c.level ? t("clinic.forLevel", { level: t(`levels.${c.level}`) }) : t("clinic.anyLevel")}</span>
          {fromLink ? <span className="tag tag-court">{t("clinic.fromLink")}</span> : null}
        </p>
        {c.title ? (
          <>
            <h3 className="h3">{c.title}</h3>
            <p className="small">{t("clinic.headline", { skill: t(`skills.${c.focus}`), coach: coach.name })}</p>
          </>
        ) : (
          <h3 className="h3">{t("clinic.headline", { skill: t(`skills.${c.focus}`), coach: coach.name })}</h3>
        )}
        <p className="small muted">
          {formatDay(c.start, venue.timezone, locale)}, {formatTime(c.start, venue.timezone, locale)}–
          {formatTime(c.end, venue.timezone, locale)} {formatTzName(venue.timezone, locale)} · {venue.name} ·{" "}
          {t("common.court")} {courtById(c.courtId)?.name}
        </p>
        <ListingSummary info={c} venueId={c.venueId} />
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
        ) : !full ? (
          <button type="button" className="btn btn-secondary btn-small" onClick={onJoin}>
            {t("clinic.join")}
          </button>
        ) : waiting ? (
          <>
            <span className="tag tag-solid">{t("waitlist.position", { n: waiting.position })}</span>
            <button type="button" className="btn btn-ghost btn-small" onClick={() => leaveWaitlist(waiting.id)}>
              {t("waitlist.leave")}
            </button>
          </>
        ) : (
          <>
            <span className="tag">{t("clinic.full")}</span>
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={() =>
                joinWaitlist({
                  id: `wl-${c.id}`,
                  kind: "clinic",
                  refId: c.id,
                  venueId: c.venueId,
                  start: c.start,
                  end: c.end,
                  title: t("clinic.headline", { skill: t(`skills.${c.focus}`), coach: coach.name }),
                  position: (sampleWaitlistCounts[c.id] ?? 0) + 1,
                })
              }
            >
              {t("waitlist.join")}
            </button>
          </>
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
  const [agreed, setAgreed] = useState(false);
  const pass = activePass(useMyPasses());
  const [method, setMethod] = useState<(typeof PAY_METHODS)[number] | "pass">(pass ? "pass" : "qris");
  const usingPass = method === "pass" && pass !== undefined;
  const payNow = usingPass ? passTopUp(price.perPlayer) : price.perPlayer;
  const [error, setError] = useState("");
  // Seats are re-checked at payment; the real API takes the seat in the same transaction.
  const live = useClinics().find((x) => x.id === c.id) ?? c;

  return (
    <div className="stack">
      <ListingDetails info={c} kind="clinic" refId={c.id} alt={c.title ?? t("clinic.headline", { skill: t(`skills.${c.focus}`), coach: coach.name })} />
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
        <select id="clinic-pay" className="select" value={method} onChange={(e) => setMethod(e.target.value as (typeof PAY_METHODS)[number] | "pass")}>
          {pass ? (
            <option value="pass">{t("passes.payWith", { left: pass.sessions - pass.used })}</option>
          ) : null}
          {PAY_METHODS.map((m) => (
            <option key={m} value={m}>
              {t(`payMethods.${m}`)}
            </option>
          ))}
        </select>
        {usingPass ? (
          <p className="hint">
            {payNow > 0
              ? t("passes.topUp", { cap: formatIdr(PASS_SESSION_CAP, locale), amount: formatIdr(payNow, locale) })
              : t("passes.covered")}
          </p>
        ) : null}
      </div>
      <div className="stack-sm">
        <h3 className="h3">{t("book.cancelPolicy")}</h3>
        <table className="table small">
          <caption className="sr-only">{t("book.cancelPolicy")}</caption>
          <tbody>
            {tiers.map((tier, i) => (
              <tr key={tier.hoursBefore}>
                <th scope="row">{tierLabel(t, tiers, i)}</th>
                <td className="right num">
                  {usingPass
                    ? [
                        tier.refundBp === 10_000 ? t("passes.sessionReturns") : t("passes.sessionLost"),
                        payNow > 0 ? formatIdr(shareBp(payNow, tier.refundBp, policy.rounding), locale) : "",
                      ]
                        .filter(Boolean)
                        .join(" + ")
                    : formatIdr(shareBp(payNow, tier.refundBp, policy.rounding), locale)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <TermsConsent terms={c.terms} checked={agreed} onChange={setAgreed} id={`agree-${c.id}`} />
      {error ? (
        <p className="error-text" role="alert">
          {error}
        </p>
      ) : null}
      <button
        type="button"
        className="btn btn-primary"
        disabled={Boolean(c.terms) && !agreed}
        onClick={() => {
          if (live.joined.length >= live.seats) {
            setError(t("clinic.fullNow"));
            return;
          }
          joinClinic(c.id);
          if (usingPass && pass) updatePass({ ...pass, used: pass.used + 1 });
          addScheduleItem({
            id: `cl-${c.id}`,
            kind: "clinic",
            title: c.title ?? t("clinic.headline", { skill: t(`skills.${c.focus}`), coach: coach.name }),
            venueId: c.venueId,
            courtId: c.courtId,
            start: c.start,
            end: c.end,
            amount: payNow,
            code: bookingCode(),
            cancellationTiers: tiers,
            ...(usingPass && pass ? { passId: pass.id } : {}),
          });
          onJoined(coach.name);
        }}
      >
        {usingPass && payNow === 0
          ? t("passes.joinWithPass")
          : t("clinic.payJoin", { amount: formatIdr(payNow, locale) })}
      </button>
    </div>
  );
}
