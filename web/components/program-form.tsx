"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { LEVELS, OWNED_VENUE_IDS, coachById, coaches, venues, type Host, type LevelId, type Program } from "@/lib/data";
import { formatIdr } from "@/lib/format";
import { pickRoutineCourt } from "@/lib/rules";
import { addProgram } from "@/lib/store";
import { ListingFields, commitPhotos, emptyListing, hostFor, listingInfo, useListingValidation, type ListingErrors } from "./listing-fields";
import { weekdayName } from "./program-list";

type Errors = Partial<Record<"name" | "coach" | "term" | "sessions" | "capacity" | "fee" | "court", string>>;

/**
 * AC-4: a routine class by term with a weekly schedule, level band, age group, coach,
 * capacity and fee. Academy admins pick the coach; a coach creating their own class
 * passes `fixedCoachId`.
 */
export function ProgramForm({ fixedCoachId, hostRole = fixedCoachId ? "coach" : "academy" }: { fixedCoachId?: string; hostRole?: Host["role"] }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [name, setName] = useState("");
  const [level, setLevel] = useState<LevelId>("silver");
  const [ageGroup, setAgeGroup] = useState<"adult" | "junior">("adult");
  const fixedCoach = fixedCoachId ? coachById(fixedCoachId) : undefined;
  const venueChoices = fixedCoach
    ? venues.filter((v) => fixedCoach.venueIds.includes(v.id))
    : hostRole === "venue"
      ? venues.filter((v) => OWNED_VENUE_IDS.includes(v.id))
      : venues;
  const [listing, setListing] = useState(emptyListing());
  const [listingErrors, setListingErrors] = useState<ListingErrors>({});
  const validateListing = useListingValidation();
  const [venueId, setVenueId] = useState(venueChoices[0].id);
  const [coachId, setCoachId] = useState(fixedCoachId ?? "");
  const [weekday, setWeekday] = useState(2);
  const [startHour, setStartHour] = useState(19);
  const [minutes, setMinutes] = useState(90);
  const [termStart, setTermStart] = useState("2027-01-05");
  const [termEnd, setTermEnd] = useState("2027-03-30");
  const [sessions, setSessions] = useState("12");
  const [capacity, setCapacity] = useState("8");
  const [fee, setFee] = useState("");
  const [errors, setErrors] = useState<Errors>({});

  const venueCoaches = coaches.filter((c) => c.venueIds.includes(venueId));
  const coach = coaches.find((c) => c.id === coachId);
  const coachFree =
    coach?.availability.some(
      (b) => b.venueId === venueId && b.weekday === weekday && startHour >= b.startHour && startHour + minutes / 60 <= b.endHour,
    ) ?? true;
  const feeNum = Number(fee.replace(/\D/g, ""));
  const sessionsNum = Number(sessions);
  const perSession = feeNum > 0 && sessionsNum > 0 ? Math.floor(feeNum / sessionsNum) : 0;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: Errors = {};
    if (!name.trim()) next.name = t("newProgram.errors.name");
    if (!coachId) next.coach = t("newProgram.errors.coach");
    if (!termStart || !termEnd || termEnd <= termStart) next.term = t("newProgram.errors.term");
    if (!Number.isInteger(sessionsNum) || sessionsNum < 1 || sessionsNum > 60) next.sessions = t("newProgram.errors.sessions");
    const capNum = Number(capacity);
    if (!Number.isInteger(capNum) || capNum < 2 || capNum > 16) next.capacity = t("newProgram.errors.capacity");
    if (!feeNum) next.fee = t("newProgram.errors.fee");
    const courtId = pickRoutineCourt(venueId, weekday, startHour, minutes, termStart);
    if (!courtId && !next.term) next.court = t("newProgram.errors.court");
    setErrors(next);
    const le = validateListing(listing, false);
    setListingErrors(le);
    if (Object.keys(le).length && !Object.keys(next).length) {
      document.getElementById(`p-listing-${Object.keys(le)[0] === "description" ? "desc" : Object.keys(le)[0]}`)?.focus();
      return;
    }
    if (Object.keys(next).length) {
      document.getElementById(`f-${Object.keys(next)[0]}`)?.focus();
      return;
    }
    const id = `new-${Date.now()}`;
    const program: Program = {
      id,
      name: name.trim(),
      level,
      ageGroup,
      venueId,
      courtId: courtId!,
      coachIds: [coachId],
      schedule: [{ weekday, startHour, minutes }],
      termStart,
      termEnd,
      totalSessions: sessionsNum,
      sessionsHeld: 0,
      capacity: capNum,
      enrolled: 0,
      waitlist: 0,
      fee: feeNum,
      ...listingInfo({ ...listing, title: "" }, hostFor(hostRole)),
    };
    addProgram(program);
    commitPhotos("program", id, listing);
    router.push(
      hostRole === "coach" ? `/${locale}/coach/classes?created=${id}` : hostRole === "venue" ? `/${locale}/venue/host?created=${id}` : `/${locale}/academy?created=${id}`,
    );
  };

  const err = (key: keyof Errors) =>
    errors[key] ? (
      <p id={`f-${key}-error`} className="error-text">
        {errors[key]}
      </p>
    ) : null;
  const described = (key: keyof Errors) => (errors[key] ? `f-${key}-error` : undefined);

  return (
    <form className="stack-xl" onSubmit={submit} noValidate>
      <section className="stack" aria-labelledby="basics">
        <h2 id="basics" className="h2">
          {t("newProgram.basics")}
        </h2>
        <div className="field">
          <label htmlFor="f-name">{t("newProgram.name")}</label>
          <input id="f-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={t("newProgram.namePlaceholder")} aria-invalid={Boolean(errors.name) || undefined} aria-describedby={described("name")} />
          {err("name")}
        </div>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="f-level">{t("programs.level")}</label>
            <select id="f-level" className="select" value={level} onChange={(e) => setLevel(e.target.value as LevelId)}>
              {LEVELS.map((l) => (
                <option key={l.id} value={l.id}>
                  {t(`levels.${l.id}`)}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="f-age">{t("programs.age")}</label>
            <select id="f-age" className="select" value={ageGroup} onChange={(e) => setAgeGroup(e.target.value as "adult" | "junior")}>
              <option value="adult">{t("programs.ages.adult")}</option>
              <option value="junior">{t("programs.ages.junior")}</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="f-venue">{t("coach.venue")}</label>
            <select
              id="f-venue"
              className="select"
              value={venueId}
              onChange={(e) => {
                setVenueId(e.target.value);
                if (!fixedCoachId) setCoachId("");
              }}
            >
              {venueChoices.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </div>
          {fixedCoach ? null : (
            <div className="field">
              <label htmlFor="f-coach">{t("newProgram.coach")}</label>
              <select id="f-coach" className="select" value={coachId} onChange={(e) => setCoachId(e.target.value)} aria-invalid={Boolean(errors.coach) || undefined} aria-describedby={described("coach")}>
                <option value="">{t("newProgram.pickCoach")}</option>
                {venueCoaches.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {err("coach")}
            </div>
          )}
        </div>
      </section>

      <section className="stack" aria-labelledby="when">
        <h2 id="when" className="h2">
          {t("newProgram.when")}
        </h2>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="f-day">{t("availability.day")}</label>
            <select id="f-day" className="select" value={weekday} onChange={(e) => setWeekday(Number(e.target.value))}>
              {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                <option key={d} value={d}>
                  {weekdayName(d, locale)}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="f-hour">{t("book.start")}</label>
            <select id="f-hour" className="select" value={startHour} onChange={(e) => setStartHour(Number(e.target.value))}>
              {Array.from({ length: 16 }, (_, i) => i + 7).map((h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, "0")}.00
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="f-minutes">{t("book.duration")}</label>
            <select id="f-minutes" className="select" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
              {[60, 90, 120].map((m) => (
                <option key={m} value={m}>
                  {t("common.minutes", { n: m })}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="f-term">{t("newProgram.termStart")}</label>
            <input id="f-term" type="date" className="input" value={termStart} onChange={(e) => setTermStart(e.target.value)} aria-invalid={Boolean(errors.term) || undefined} aria-describedby={described("term")} />
          </div>
          <div className="field">
            <label htmlFor="f-term-end">{t("newProgram.termEnd")}</label>
            <input id="f-term-end" type="date" className="input" value={termEnd} onChange={(e) => setTermEnd(e.target.value)} aria-invalid={Boolean(errors.term) || undefined} aria-describedby={described("term")} />
          </div>
        </div>
        {err("term")}
        {err("court")}
        {coach && !coachFree ? (
          <p className="notice notice-danger" role="status">
            {t("newProgram.coachNotFree", { coach: coach.name })}
          </p>
        ) : null}
      </section>

      <section className="stack" aria-labelledby="money">
        <h2 id="money" className="h2">
          {t("newProgram.money")}
        </h2>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="f-sessions">{t("newProgram.sessions")}</label>
            <input id="f-sessions" className="input" inputMode="numeric" value={sessions} onChange={(e) => setSessions(e.target.value.replace(/\D/g, ""))} aria-invalid={Boolean(errors.sessions) || undefined} aria-describedby={described("sessions")} />
            {err("sessions")}
          </div>
          <div className="field">
            <label htmlFor="f-capacity">{t("newProgram.capacity")}</label>
            <input id="f-capacity" className="input" inputMode="numeric" value={capacity} onChange={(e) => setCapacity(e.target.value.replace(/\D/g, ""))} aria-invalid={Boolean(errors.capacity) || undefined} aria-describedby={described("capacity")} />
            {err("capacity")}
          </div>
          <div className="field">
            <label htmlFor="f-fee">{t("newProgram.fee")}</label>
            <input id="f-fee" className="input" inputMode="numeric" value={fee} onChange={(e) => setFee(e.target.value.replace(/\D/g, ""))} placeholder="3600000" aria-invalid={Boolean(errors.fee) || undefined} aria-describedby={described("fee") ?? "f-fee-hint"} />
            {err("fee") ?? (
              <p id="f-fee-hint" className="hint">
                {perSession ? t("newProgram.perSession", { amount: formatIdr(perSession, locale) }) : t("newProgram.feeHint")}
              </p>
            )}
          </div>
        </div>
      </section>

      <ListingFields value={listing} onChange={setListing} errors={listingErrors} idPrefix="p-listing" showTitle={false} />

      <div>
        <button type="submit" className="btn btn-primary">
          {t("newProgram.create")}
        </button>
      </div>
    </form>
  );
}
