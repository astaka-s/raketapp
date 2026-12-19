"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { coaches, courtById, localParts, nextDays, venueById, type Coach } from "@/lib/data";
import { formatDay, formatIdr, formatTime, formatTzName, initials } from "@/lib/format";
import { lessonPrice, lessonSlots, type LessonSlot } from "@/lib/rules";
import { addScheduleItem, bookingCode } from "@/lib/store";
import { useSchedule } from "./upcoming";
import { EmptyState, LoadingLine } from "./states";

type Format = "one" | "two" | "group";
const FORMATS: Format[] = ["one", "two", "group"];

export function CoachBooking() {
  const { t, locale } = useI18n();
  const [coach, setCoach] = useState<Coach>(coaches[0]);
  const [venueId, setVenueId] = useState(coaches[0].venueIds[0]);
  const days = nextDays(7);
  const [date, setDate] = useState(days[1]);
  const [format, setFormat] = useState<Format>("one");
  const [slot, setSlot] = useState<LessonSlot | null>(null);
  const [stage, setStage] = useState<"pick" | "paying" | "done">("pick");
  const [code, setCode] = useState("");
  const mine = useSchedule();

  const venue = venueById(venueId)!;
  const slots = lessonSlots(coach.id, venueId, date, 60, mine).filter(
    (s) => !(stage === "done" && slot && s.start === slot.start),
  );
  const rate = coach.rates[format];
  const priceFor = (s: LessonSlot) => lessonPrice(rate, venue, date, localParts(s.start, venue.utcOffsetHours).hour, 60);

  const pickCoach = (c: Coach) => {
    setCoach(c);
    setVenueId(c.venueIds[0]);
    setSlot(null);
    setStage("pick");
  };

  const book = () => {
    if (!slot) return;
    setStage("paying");
    globalThis.setTimeout(() => {
      const c = bookingCode();
      addScheduleItem({
        id: `ls-${c}`,
        kind: "lesson",
        title: `${coach.name}, ${t(`coach.formats.${format}`)}`,
        venueId,
        courtId: slot.courtId,
        start: slot.start,
        end: slot.end,
        amount: priceFor(slot).athletePays,
        code: c,
      });
      setCode(c);
      setStage("done");
    }, 900);
  };

  const price = slot ? priceFor(slot) : null;

  return (
    <div className="stack-xl">
      <section aria-labelledby="pick-coach" className="stack">
        <h2 id="pick-coach" className="h2">
          {t("coach.step1")}
        </h2>
        <div className="chips" role="radiogroup" aria-labelledby="pick-coach">
          {coaches.map((c) => (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={c.id === coach.id}
              className="chip"
              style={{ minHeight: 64 }}
              onClick={() => pickCoach(c)}
            >
              <span className="avatar" aria-hidden="true">
                {initials(c.name)}
              </span>
              <span style={{ textAlign: "left" }}>
                {c.name}
                <span className="small" style={{ display: "block", fontWeight: 400 }}>
                  {t(`coach.employment.${c.employment}`)} · {c.specialities.map((s) => t(`skills.${s}`)).join(", ")}
                </span>
              </span>
            </button>
          ))}
        </div>
        <p className="small muted">
          {t("coach.rates", {
            one: formatIdr(coach.rates.one, locale),
            two: formatIdr(coach.rates.two, locale),
            group: formatIdr(coach.rates.group, locale),
          })}
        </p>
      </section>

      <div className="split">
        <section aria-labelledby="pick-where" className="stack-lg">
          <h2 id="pick-where" className="h2">
            {t("coach.step2")}
          </h2>
          <fieldset className="stack-sm">
            <legend>{t("coach.venue")}</legend>
            <div className="chips">
              {coach.venueIds.map((id) => (
                <button
                  key={id}
                  type="button"
                  className="chip"
                  aria-pressed={id === venueId}
                  onClick={() => {
                    setVenueId(id);
                    setSlot(null);
                    setStage("pick");
                  }}
                >
                  {venueById(id)?.name}
                </button>
              ))}
            </div>
            {coach.employment === "freelance" ? (
              <p className="hint">{t("coach.bufferHint", { n: coach.travelBufferMin })}</p>
            ) : null}
          </fieldset>
          <fieldset className="stack-sm">
            <legend>{t("book.date")}</legend>
            <div className="chips">
              {days.map((d) => (
                <button
                  key={d}
                  type="button"
                  className="chip chip-day"
                  aria-pressed={d === date}
                  onClick={() => {
                    setDate(d);
                    setSlot(null);
                    setStage("pick");
                  }}
                >
                  {formatDay(`${d}T05:00:00Z`, venue.timezone, locale)}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="stack-sm">
            <legend>{t("coach.format")}</legend>
            <div className="chips">
              {FORMATS.map((f) => (
                <button key={f} type="button" className="chip" aria-pressed={f === format} onClick={() => setFormat(f)}>
                  {t(`coach.formats.${f}`)}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="stack-sm">
            <legend>{t("coach.times", { tz: formatTzName(venue.timezone, locale) })}</legend>
            {slots.length === 0 ? (
              <EmptyState title={t("coach.noTimesTitle")} body={t("coach.noTimesBody")} />
            ) : (
              <div className="chips">
                {slots.map((s) => (
                  <button
                    key={s.start}
                    type="button"
                    className="chip"
                    aria-pressed={slot?.start === s.start}
                    onClick={() => {
                      setSlot(s);
                      setStage("pick");
                    }}
                  >
                    {formatTime(s.start, venue.timezone, locale)}
                  </button>
                ))}
              </div>
            )}
            <p className="hint">{t("coach.timesHint")}</p>
          </fieldset>
        </section>

        <aside className="panel stack" aria-labelledby="lesson-summary">
          <h2 id="lesson-summary" className="h2">
            {t("coach.summary")}
          </h2>
          {stage === "done" ? (
            <div className="stack-sm" role="status">
              <p className="label">{t("book.confirmedLabel")}</p>
              <p className="big-num" style={{ fontSize: "3rem" }}>
                {code}
              </p>
              <p>{t("coach.bookedBody")}</p>
            </div>
          ) : stage === "paying" ? (
            <LoadingLine text={t("book.paying")} />
          ) : !slot || !price ? (
            <p className="muted">{t("coach.pickTime")}</p>
          ) : (
            <>
              <dl className="kv">
                <dt>{t("book.when")}</dt>
                <dd>
                  {formatDay(slot.start, venue.timezone, locale)}, {formatTime(slot.start, venue.timezone, locale)}
                </dd>
                <dt>{t("match.where")}</dt>
                <dd>
                  {venue.name}, {t("common.court")} {courtById(slot.courtId)?.name}
                </dd>
                <dt>{t("coach.coachFee")}</dt>
                <dd>{formatIdr(rate, locale)}</dd>
                {venue.courtFeeRule === "athlete_pays_both" ? (
                  <>
                    <dt>{t("coach.courtFee")}</dt>
                    <dd>{formatIdr(price.courtFee, locale)}</dd>
                  </>
                ) : null}
                <dt>{t("coach.youPay")}</dt>
                <dd className="total">{formatIdr(price.athletePays, locale)}</dd>
              </dl>
              <div className="stack-sm">
                <h3 className="h3">{t("coach.splitTitle")}</h3>
                <p className="small">{t(`coach.rule.${venue.courtFeeRule}`)}</p>
                <table className="table small">
                  <caption className="sr-only">{t("coach.splitTitle")}</caption>
                  <tbody>
                    <tr>
                      <th scope="row">{coach.name}</th>
                      <td className="right num">{formatIdr(price.coachGets, locale)}</td>
                    </tr>
                    <tr>
                      <th scope="row">{venue.name}</th>
                      <td className="right num">{formatIdr(price.venueGets, locale)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <button type="button" className="btn btn-primary" onClick={book}>
                {t("book.payAmount", { amount: formatIdr(price.athletePays, locale) })}
              </button>
              <p className="hint">{t("book.prototypePayment")}</p>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
