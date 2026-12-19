"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { COACH_ME, LEVELS, SKILLS, clinicReservation, coachById, nextDays, venueById, type LevelId, type Skill } from "@/lib/data";
import { formatDay, formatIdr, formatPercent } from "@/lib/format";
import { bookClinic, clinicPrice } from "@/lib/rules";
import { addClinic, useCreatedClinics } from "@/lib/store";

const DURATIONS = [60, 90, 120];
/** One padel court holds up to 8 players drilling at once. */
export const MAX_SEATS = 8;
const MIN_FEE = 50_000;

/** A coach books the court first; players are invited or join afterwards. Seats are set here. */
export function ClinicForm() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const coach = coachById(COACH_ME)!;
  const created = useCreatedClinics();
  const days = nextDays(14);
  const [venueId, setVenueId] = useState(coach.venueIds[0]);
  const [date, setDate] = useState(days[1]);
  const [hour, setHour] = useState(17);
  const [minutes, setMinutes] = useState(90);
  const [seats, setSeats] = useState("4");
  const [fee, setFee] = useState("200000");
  const [level, setLevel] = useState<LevelId | "">("");
  const [focus, setFocus] = useState<Skill>(SKILLS[0]);
  const [error, setError] = useState<{ field: string; text: string } | null>(null);

  const venue = venueById(venueId)!;
  const hours: number[] = [];
  for (let h = venue.openHour; h < venue.closeHour; h++) hours.push(h);
  const seatsN = Number(seats);
  const feeN = Number(fee);
  const seatsOk = Number.isInteger(seatsN) && seatsN >= 1 && seatsN <= MAX_SEATS;
  const feeOk = Number.isInteger(feeN) && feeN >= MIN_FEE;
  const price = seatsOk && feeOk ? clinicPrice(venue, date, hour, minutes, seatsN, feeN) : null;

  return (
    <form
      className="split"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!seatsOk) return setError({ field: "seats", text: t("clinic.err.seats", { max: MAX_SEATS }) });
        if (!feeOk) return setError({ field: "fee", text: t("clinic.err.fee", { min: formatIdr(MIN_FEE, locale) }) });
        const result = bookClinic(COACH_ME, venueId, date, hour, minutes, created.map(clinicReservation));
        if ("error" in result) return setError({ field: "slot", text: t(`clinic.err.${result.error}`) });
        const id = `c-new-${Date.now().toString(36)}`;
        addClinic({
          id,
          coachId: COACH_ME,
          venueId,
          courtId: result.courtId,
          start: result.start,
          end: result.end,
          seats: seatsN,
          feePerPlayer: feeN,
          level: level || undefined,
          focus,
          joined: [],
        });
        router.push(`/${locale}/coach/clinics?created=${id}`);
      }}
    >
      <div className="panel stack-lg">
        <div className="form-grid">
          <div className="field">
            <label htmlFor="c-venue">{t("clinic.fVenue")}</label>
            <select id="c-venue" className="select" value={venueId} onChange={(e) => setVenueId(e.target.value)}>
              {coach.venueIds.map((id) => (
                <option key={id} value={id}>
                  {venueById(id)?.name}, {venueById(id)?.area}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="c-date">{t("clinic.fDate")}</label>
            <select id="c-date" className="select" value={date} onChange={(e) => setDate(e.target.value)} aria-invalid={error?.field === "slot"}>
              {days.map((d) => (
                <option key={d} value={d}>
                  {formatDay(`${d}T05:00:00Z`, venue.timezone, locale)}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="c-hour">{t("clinic.fStart")}</label>
            <select id="c-hour" className="select" value={hour} onChange={(e) => setHour(Number(e.target.value))} aria-invalid={error?.field === "slot"}>
              {hours.map((h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, "0")}.00
                </option>
              ))}
            </select>
          </div>
        </div>

        <fieldset className="stack-sm">
          <legend>{t("clinic.fDuration")}</legend>
          <div className="chips">
            {DURATIONS.map((d) => (
              <label key={d} className="chip">
                <input type="radio" name="duration" checked={minutes === d} onChange={() => setMinutes(d)} />
                {t("common.minutes", { n: d })}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="form-grid">
          <div className="field">
            <label htmlFor="c-seats">{t("clinic.fSeats")}</label>
            <input
              id="c-seats"
              className="input input-num"
              inputMode="numeric"
              value={seats}
              aria-invalid={error?.field === "seats"}
              aria-describedby="c-seats-hint"
              onChange={(e) => setSeats(e.target.value.replace(/\D/g, "").slice(0, 2))}
            />
            <p id="c-seats-hint" className="hint">
              {t("clinic.fSeatsHint", { max: MAX_SEATS })}
            </p>
          </div>
          <div className="field">
            <label htmlFor="c-fee">{t("clinic.fFee")}</label>
            <input
              id="c-fee"
              className="input"
              inputMode="numeric"
              value={fee}
              aria-invalid={error?.field === "fee"}
              onChange={(e) => setFee(e.target.value.replace(/\D/g, "").slice(0, 8))}
            />
          </div>
          <div className="field">
            <label htmlFor="c-level">{t("clinic.fLevel")}</label>
            <select id="c-level" className="select" value={level} onChange={(e) => setLevel(e.target.value as LevelId | "")}>
              <option value="">{t("clinic.anyLevel")}</option>
              {LEVELS.map((l) => (
                <option key={l.id} value={l.id}>
                  {t(`levels.${l.id}`)}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="c-focus">{t("clinic.fFocus")}</label>
            <select id="c-focus" className="select" value={focus} onChange={(e) => setFocus(e.target.value as Skill)}>
              {SKILLS.map((s) => (
                <option key={s} value={s}>
                  {t(`skills.${s}`)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error ? (
          <p className="error-text" role="alert">
            {error.text}
          </p>
        ) : null}
        <div>
          <button type="submit" className="btn btn-primary">
            {t("clinic.fSubmit")}
          </button>
        </div>
      </div>

      <aside className="court stack" aria-labelledby="price-heading">
        <h2 id="price-heading" className="h2">
          {t("clinic.priceTitle")}
        </h2>
        {price ? (
          <>
            <p>
              <span className="label on-court-2">{t("clinic.pricePlayer")}</span>
              <br />
              <span className="big-num" style={{ fontSize: "clamp(2rem, 5vw, 2.7rem)" }}>
                {formatIdr(price.perPlayer, locale)}
              </span>
            </p>
            <hr className="service-line" />
            <dl className="kv">
              <dt className="on-court-2">{t("clinic.priceCoach")}</dt>
              <dd>{formatIdr(price.coachPaysNow, locale)}</dd>
              <dt className="on-court-2">{t("clinic.priceVenue")}</dt>
              <dd>{formatIdr(price.venuePerSeat, locale)}</dd>
              <dt className="on-court-2">{t("clinic.priceFull")}</dt>
              <dd>{formatIdr((price.perPlayer - price.venuePerSeat) * seatsN, locale)}</dd>
            </dl>
            <p className="small on-court-2">
              {t(`clinic.rule.${venue.courtFeeRule}`, {
                seats: seatsN,
                pct: formatPercent(venue.revenueShareBp / 10_000, locale),
              })}
            </p>
          </>
        ) : (
          <p className="on-court-2">{t("clinic.priceWaiting")}</p>
        )}
      </aside>
    </form>
  );
}
