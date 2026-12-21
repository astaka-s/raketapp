"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/client";
import {
  PROTOTYPE_NOW,
  addMinutes,
  atLocal,
  clinicReservation,
  nextDays,
  type Venue,
} from "@/lib/data";
import { formatDay, formatIdr, formatTime, formatTzName } from "@/lib/format";
import { assignCourt, courtPrice, freeCourtCount, peakKind, shareBp, splitEvenly } from "@/lib/rules";
import {
  addScheduleItem,
  bookingCode,
  joinWaitlist,
  leaveWaitlist,
  useCreatedClinics,
  useNowSeconds,
  usePaymentPolicy,
  useWaitlist,
} from "@/lib/store";
import { splitTerms, tierLabel } from "./policy-text";
import { DateStrip } from "./date-strip";

const DURATIONS = [60, 90, 120];
export const PAY_METHODS = ["qris", "gopay", "ovo", "dana", "shopeepay", "va", "card"] as const;

type Selection = { hour: number };
type Stage = "pick" | "checkout" | "paying" | "done" | "expired";

export function VenueBooking({ venue }: { venue: Venue }) {
  const { t, locale } = useI18n();
  const params = useSearchParams();
  const days = nextDays(14);
  const initialDate = days.includes(params.get("date") ?? "") ? params.get("date")! : days[0];
  const initialMinutes = DURATIONS.includes(Number(params.get("minutes"))) ? Number(params.get("minutes")) : 90;

  const [date, setDate] = useState(initialDate);
  const [minutes, setMinutes] = useState(initialMinutes);
  // A start time picked on the search page arrives as ?hour= and is preselected.
  const linkedHour = Number(params.get("hour"));
  const [selected, setSelected] = useState<Selection | null>(
    Number.isInteger(linkedHour) && linkedHour >= venue.openHour && linkedHour < venue.closeHour && params.get("hour") ? { hour: linkedHour } : null,
  );
  const [rawStage, setStage] = useState<Stage>("pick");
  const linked = selected !== null && params.get("hour") !== null;
  // Coming from a time on the search page: go straight to the checkout for it.
  useEffect(() => {
    if (linked) document.getElementById("checkout-heading")?.scrollIntoView({ block: "start" });
    // Only on arrival; later picks on this page don't scroll.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [holdUntil, setHoldUntil] = useState(0);
  const [split, setSplit] = useState(false);
  const [method, setMethod] = useState<(typeof PAY_METHODS)[number]>("qris");
  const [confirmed, setConfirmed] = useState<{ code: string; paid: number; courtName: string } | null>(null);
  const [extra, setExtra] = useState<Array<{ courtId: string; start: string; end: string }>>([]);
  const now = useNowSeconds();
  const createdClinics = useCreatedClinics();
  const policy = usePaymentPolicy(venue.id);
  const waitlist = useWaitlist();
  const tiers = policy.cancellationTiers;
  const holdSeconds = policy.holdMinutes * 60;

  const hours: number[] = [];
  for (let h = venue.openHour; h + minutes / 60 <= venue.closeHour; h++) hours.push(h);

  const secondsLeft = rawStage === "checkout" && now > 0 ? Math.max(holdUntil - now, 0) : holdSeconds;
  // The hold runs out if the user is still deciding when it ends (BK-2).
  const stage: Stage = rawStage === "checkout" && now > 0 && secondsLeft === 0 ? "expired" : rawStage;

  // Include bookings made here and coach-created clinics so free-court counts stay honest.
  const extraRes = [
    ...createdClinics.filter((c) => c.venueId === venue.id).map(clinicReservation),
    ...extra.map((e, i) => ({ id: `x${i}`, kind: "booking" as const, ...e })),
  ];

  const price = selected ? courtPrice(venue, date, selected.hour, minutes) : 0;
  const shares = splitEvenly(price, policy.splitPlayers);
  const payNow = split ? shares[0] : price;
  const start = selected ? atLocal(date, selected.hour, venue.utcOffsetHours) : "";
  const end = selected ? addMinutes(start, minutes) : "";

  const changeFilter = (fn: () => void) => {
    fn();
    setSelected(null);
    if (stage !== "done") setStage("pick");
  };

  const beginCheckout = () => {
    setHoldUntil(Math.floor(Date.now() / 1000) + holdSeconds);
    setStage("checkout");
  };

  const pay = () => {
    if (!selected) return;
    const court = assignCourt(venue.id, start, end, extraRes);
    if (!court) {
      // Every court filled up during the hold; the real hold reserves a court so this cannot happen.
      setSelected(null);
      setStage("pick");
      return;
    }
    setStage("paying");
    window.setTimeout(() => {
      const code = bookingCode();
      addScheduleItem({
        id: `b-${code}`,
        kind: "court",
        title: `${venue.name}, ${t("common.court")} ${court.name}`,
        venueId: venue.id,
        courtId: court.id,
        start,
        end,
        amount: payNow,
        code,
        cancellationTiers: tiers,
      });
      setExtra((cur) => [...cur, { courtId: court.id, start, end }]);
      setConfirmed({ code, paid: payNow, courtName: court.name });
      setStage("done");
    }, 900);
  };

  const mmss = `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")}`;

  return (
    <div className="split">
      <div className="stack-lg">
        <div className="stack">
          <DateStrip
            days={days}
            value={date}
            onChange={(d) => changeFilter(() => setDate(d))}
            label={t("book.date")}
            timeZone={venue.timezone}
          />
          <div className="segmented segmented-full" role="group" aria-label={t("book.duration")}>
            {DURATIONS.map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={d === minutes}
                onClick={() => changeFilter(() => setMinutes(d))}
              >
                {t("common.minutes", { n: d })}
              </button>
            ))}
          </div>
          <p className="hint">
            {t("book.timesIn", { tz: formatTzName(venue.timezone, locale) })}
          </p>
        </div>

        <div className="stack-sm">
          <h2 className="h3" id="times-heading">
            {t("book.gridLabel")}
          </h2>
          <ul className="time-grid" aria-labelledby="times-heading">
            {hours.map((h) => {
              const s = atLocal(date, h, venue.utcOffsetHours);
              const e = addMinutes(s, minutes);
              const past = s <= PROTOTYPE_NOW;
              const free = past ? 0 : freeCourtCount(venue.id, s, e, extraRes);
              const isSel = selected?.hour === h;
              const wlId = `wl-${venue.id}-${s}-${minutes}`;
              const waiting = waitlist.find((w) => w.id === wlId);
              if (!past && free === 0) {
                // BK-6: a full slot can be queued for; the first in line is offered a freed court.
                return (
                  <li key={h}>
                    <div className="slot slot-full">
                      <span className="slot-time">
                        {formatTime(s, venue.timezone, locale)}–{formatTime(e, venue.timezone, locale)}
                      </span>
                      <span className="slot-sub">
                        {waiting ? t("waitlist.position", { n: waiting.position }) : t("book.full")}
                      </span>
                      <button
                        type="button"
                        className="btn btn-ghost btn-small"
                        onClick={() =>
                          waiting
                            ? leaveWaitlist(wlId)
                            : joinWaitlist({
                                id: wlId,
                                kind: "court",
                                refId: `${venue.id}:${s}:${minutes}`,
                                venueId: venue.id,
                                start: s,
                                end: e,
                                title: t("waitlist.courtTitle", { venue: venue.name }),
                                position: 1,
                              })
                        }
                      >
                        {waiting ? t("waitlist.leave") : t("waitlist.join")}
                      </button>
                    </div>
                  </li>
                );
              }
              return (
                <li key={h}>
                  <button
                    type="button"
                    className="slot"
                    disabled={free === 0 || stage === "paying"}
                    aria-pressed={isSel}
                    onClick={() => {
                      setSelected({ hour: h });
                      setStage("pick");
                    }}
                  >
                    <span className="slot-time">
                      {formatTime(s, venue.timezone, locale)}–{formatTime(e, venue.timezone, locale)}
                    </span>
                    {free > 0 ? (
                      <>
                        <span>{formatIdr(courtPrice(venue, date, h, minutes), locale)}</span>
                        <span className="slot-sub">
                          {t(`book.${peakKind(date, h, minutes)}`)} ·{" "}
                          {free === 1 ? t("book.freeCourtsOne") : t("book.freeCourts", { n: free })}
                        </span>
                      </>
                    ) : (
                      <span className="slot-sub">{past ? t("book.past") : t("book.full")}</span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <aside className="panel stack" aria-labelledby="checkout-heading" style={{ position: "sticky", top: "var(--s4)" }}>
        <h2 id="checkout-heading" className="h2">
          {t("book.checkout")}
        </h2>

        {stage === "done" && confirmed ? (
          <div className="stack" role="status">
            <p className="label">{t("book.confirmedLabel")}</p>
            <p className="big-num" style={{ fontSize: "3rem" }}>
              {confirmed.code}
            </p>
            <p>{t("book.assignedCourt", { court: confirmed.courtName })}</p>
            <p>{t("book.confirmedBody", { amount: formatIdr(confirmed.paid, locale) })}</p>
            {split ? <p className="hint">{t("book.splitLinks", { others: policy.splitPlayers - 1 })}</p> : null}
            <div className="btn-row">
              <Link href={`/${locale}/player/schedule`} className="btn btn-secondary btn-small">
                {t("book.openTicket")}
              </Link>
              <button
                type="button"
                className="btn btn-ghost btn-small"
                onClick={() => {
                  setSelected(null);
                  setConfirmed(null);
                  setStage("pick");
                }}
              >
                {t("book.bookAnother")}
              </button>
            </div>
          </div>
        ) : stage === "expired" ? (
          <div className="stack-sm">
            <p className="notice notice-danger" role="alert">
              {t("book.holdExpired", { m: policy.holdMinutes })}
            </p>
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={() => {
                setSelected(null);
                setStage("pick");
              }}
            >
              {t("book.pickAgain")}
            </button>
          </div>
        ) : !selected ? (
          <p className="muted">{t("book.pickSlot")}</p>
        ) : (
          <>
            <dl className="kv">
              <dt>{t("book.when")}</dt>
              <dd>
                {formatDay(start, venue.timezone, locale)}, {formatTime(start, venue.timezone, locale)}–
                {formatTime(end, venue.timezone, locale)}
              </dd>
              <dt>{t("common.court")}</dt>
              <dd>{t("book.courtAuto")}</dd>
              <dt>{t("book.price")}</dt>
              <dd className="total">{formatIdr(price, locale)}</dd>
            </dl>

            {stage === "pick" ? (
              <button type="button" className="btn btn-secondary" onClick={beginCheckout}>
                {t("book.holdAndContinue", { m: policy.holdMinutes })}
              </button>
            ) : (
              <div className="stack">
                <p className="row" aria-live="off">
                  <span className="tag tag-court">{t("book.held")}</span>
                  <span className="num" role="timer" aria-label={t("book.holdTimerLabel", { time: mmss })}>
                    {mmss}
                  </span>
                </p>

                <fieldset className="stack-sm">
                  <legend>{t("book.whoPays")}</legend>
                  <div className="segmented segmented-full" role="radiogroup" aria-label={t("book.whoPays")}>
                    <button type="button" role="radio" aria-checked={!split} onClick={() => setSplit(false)}>
                      {t("book.payFull")}
                    </button>
                    <button type="button" role="radio" aria-checked={split} onClick={() => setSplit(true)}>
                      {t("book.paySplit", { n: policy.splitPlayers })}
                    </button>
                  </div>
                </fieldset>

                {split ? (
                  <table className="table small">
                    <caption className="sr-only">{t("book.sharesCaption")}</caption>
                    <tbody>
                      {shares.map((s, i) => (
                        <tr key={i}>
                          <th scope="row">{i === 0 ? t("book.you") : t("book.player", { n: i + 1 })}</th>
                          <td className="right num">{formatIdr(s, locale)}</td>
                          <td className="muted">{i === 0 ? t("book.payNow") : t("book.viaLink")}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : null}
                {split ? <p className="hint">{splitTerms(t, policy)}</p> : null}

                <div className="field">
                  <label htmlFor="pay-method">{t("book.method")}</label>
                  <select
                    id="pay-method"
                    className="select"
                    value={method}
                    onChange={(e) => setMethod(e.target.value as (typeof PAY_METHODS)[number])}
                  >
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
                          <td className="right num">{formatIdr(shareBp(payNow, tier.refundBp, policy.rounding), locale)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="hint">{t("book.refundOf", { amount: formatIdr(payNow, locale) })}</p>
                </div>

                <button type="button" className="btn btn-primary" onClick={pay} disabled={stage === "paying"}>
                  {stage === "paying" ? t("book.paying") : t("book.payAmount", { amount: formatIdr(payNow, locale) })}
                </button>
              </div>
            )}
          </>
        )}
      </aside>
    </div>
  );
}
