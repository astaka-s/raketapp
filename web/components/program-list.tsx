"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { FilterBar, FilterLinkChip, FilterReset, FilterSelect } from "./filters";
import { ListingDetails, ListingSummary, TermsConsent } from "./listing-fields";
import { PhotoCover } from "./entity-photos";
import {
  LEVELS,
  TODAY,
  atLocal,
  coachById,
  programs,
  venueById,
  type LevelId,
  type Program,
} from "@/lib/data";
import { formatDay, formatIdr } from "@/lib/format";
import { proRataFee } from "@/lib/rules";
import { addScheduleItem, bookingCode, useAddedPrograms, useMyArea } from "@/lib/store";
import { AreaNote } from "./area-note";
import { Dialog } from "./dialog";
import { EmptyState } from "./states";
import { PAY_METHODS } from "./venue-booking";

const WEEKDAY_ANCHOR = "2026-12-20"; // a Sunday: +n days gives ISO weekday n

export function weekdayName(weekday: number, locale: "id" | "en") {
  const d = new Date(`${WEEKDAY_ANCHOR}T05:00:00Z`);
  d.setUTCDate(d.getUTCDate() + weekday);
  return new Intl.DateTimeFormat(locale === "id" ? "id-ID" : "en-GB", { weekday: "long", timeZone: "UTC" }).format(d);
}

export function ProgramList({ myLevel }: { myLevel: LevelId }) {
  const { t, locale } = useI18n();
  const [level, setLevel] = useState<LevelId | "all">(myLevel);
  const [age, setAge] = useState<"all" | "adult" | "junior">("all");
  const [enrolling, setEnrolling] = useState<Program | null>(null);
  const [enrolled, setEnrolled] = useState<Record<string, "enrolled" | "waitlist">>({});
  const [paying, setPaying] = useState(false);
  const params = useSearchParams();
  const coachId = params.get("coach");
  const coachName = coachId ? coachById(coachId)?.name : undefined;
  const added = useAddedPrograms();
  const { venueIds: nearIds } = useMyArea();

  // Sample classes plus ones coaches or the academy created in this browser.
  const list = [...programs, ...added].filter(
    (p) =>
      nearIds.includes(p.venueId) &&
      (level === "all" || p.level === level) &&
      (age === "all" || p.ageGroup === age) &&
      (!coachName || p.coachIds.includes(coachId!)),
  );

  const enrol = (p: Program) => {
    const full = p.enrolled >= p.capacity;
    if (full) {
      setEnrolled((c) => ({ ...c, [p.id]: "waitlist" }));
      setEnrolling(null);
      return;
    }
    setPaying(true);
    globalThis.setTimeout(() => {
      const venue = venueById(p.venueId)!;
      const s = p.schedule[0];
      const started = p.termStart <= TODAY;
      const firstDate = started ? "2026-12-26" : p.termStart;
      const start = atLocal(firstDate, s.startHour, venue.utcOffsetHours);
      addScheduleItem({
        id: `en-${p.id}`,
        kind: "program",
        title: p.name,
        venueId: p.venueId,
        courtId: p.courtId,
        start,
        end: new Date(new Date(start).getTime() + s.minutes * 60_000).toISOString(),
        amount: started ? proRataFee(p.fee, p.totalSessions, p.sessionsHeld) : p.fee,
        code: bookingCode(),
      });
      setEnrolled((c) => ({ ...c, [p.id]: "enrolled" }));
      setPaying(false);
      setEnrolling(null);
    }, 900);
  };

  return (
    <div className="stack-lg">
      <FilterBar
        label={t("filters.label")}
        foot={
          <>
            {t(list.length === 1 ? "filters.countClassesOne" : "filters.countClasses", { n: list.length })} <AreaNote inline />
          </>
        }
      >
        {coachName ? (
          <FilterLinkChip
            href={`/${locale}/player/academy/classes`}
            label={coachName}
            removeLabel={t("filters.removeCoach", { coach: coachName })}
          />
        ) : null}
        <FilterSelect
          id="pl-level"
          label={t("programs.level")}
          value={level}
          defaultValue="all"
          onChange={setLevel}
          options={[{ value: "all" as const, label: t("filters.all") }, ...LEVELS.map((l) => ({ value: l.id, label: t(`levels.${l.id}`) }))]}
        />
        <FilterSelect
          id="pl-age"
          label={t("programs.age")}
          value={age}
          defaultValue="all"
          onChange={setAge}
          options={(["all", "adult", "junior"] as const).map((a) => ({ value: a, label: a === "all" ? t("filters.all") : t(`programs.ages.${a}`) }))}
        />
        <FilterReset
          active={level !== "all" || age !== "all"}
          onReset={() => {
            setLevel("all");
            setAge("all");
          }}
        />
      </FilterBar>
      {list.length === 0 ? (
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
            title={t("programs.emptyTitle")}
            body={t("programs.emptyBody")}
            action={
              <button
                type="button"
                className="btn btn-ghost btn-small"
                onClick={() => {
                  setLevel("all");
                  setAge("all");
                }}
              >
                {t("programs.showAll")}
              </button>
            }
          />
        )
      ) : (
        <ul className="list">
          {list.map((p) => {
            const v = venueById(p.venueId)!;
            const started = p.termStart <= TODAY;
            const due = started ? proRataFee(p.fee, p.totalSessions, p.sessionsHeld) : p.fee;
            const full = p.enrolled >= p.capacity;
            const status = enrolled[p.id];
            return (
              <li key={p.id} className="split" style={{ gap: "var(--s4)" }}>
                <div className="stack-sm">
                  <PhotoCover kind="program" refId={p.id} alt={p.name} />
                  <p className="label muted">
                    {t(`levels.${p.level}`)} · {t(`programs.ages.${p.ageGroup}`)}
                  </p>
                  <h3 className="h2">{p.name}</h3>
                  <ListingSummary info={p} venueId={p.venueId} />
                  <p>
                    {p.schedule
                      .map((s) => `${weekdayName(s.weekday, locale)} ${String(s.startHour).padStart(2, "0")}.00, ${t("common.minutes", { n: s.minutes })}`)
                      .join(" · ")}
                  </p>
                  <p className="muted small">
                    {v.name} · {p.coachIds.map((c) => coachById(c)?.name).join(", ")} ·{" "}
                    {t("programs.term", {
                      start: formatDay(`${p.termStart}T05:00:00Z`, v.timezone, locale),
                      end: formatDay(`${p.termEnd}T05:00:00Z`, v.timezone, locale),
                      n: p.totalSessions,
                    })}
                  </p>
                </div>
                <div className="stack-sm" style={{ textAlign: "left" }}>
                  <p className="num" style={{ fontSize: "1.6rem" }}>
                    {formatIdr(due, locale)}
                  </p>
                  {started ? (
                    <p className="small">
                      {t("programs.proRata", {
                        left: p.totalSessions - p.sessionsHeld,
                        total: p.totalSessions,
                        full: formatIdr(p.fee, locale),
                      })}
                    </p>
                  ) : null}
                  <p className="small muted">
                    {full ? t("programs.fullWaitlist", { n: p.waitlist }) : t("programs.spots", { n: p.capacity - p.enrolled, cap: p.capacity })}
                  </p>
                  {status === "enrolled" ? (
                    <span className="tag tag-solid">{t("programs.enrolled")}</span>
                  ) : status === "waitlist" ? (
                    <span className="tag tag-court">{t("programs.onWaitlist")}</span>
                  ) : (
                    <div>
                      <button type="button" className={`btn btn-small ${full ? "btn-ghost" : "btn-secondary"}`} onClick={() => setEnrolling(p)}>
                        {full ? t("programs.joinWaitlist") : t("programs.enrol")}
                      </button>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={enrolling !== null} onClose={() => !paying && setEnrolling(null)} title={enrolling?.name ?? ""}>
        {enrolling ? (
          <EnrolBody program={enrolling} paying={paying} onConfirm={() => enrol(enrolling)} />
        ) : null}
      </Dialog>
    </div>
  );
}

function EnrolBody({ program: p, paying, onConfirm }: { program: Program; paying: boolean; onConfirm: () => void }) {
  const { t, locale } = useI18n();
  const full = p.enrolled >= p.capacity;
  const started = p.termStart <= TODAY;
  const due = started ? proRataFee(p.fee, p.totalSessions, p.sessionsHeld) : p.fee;
  const [method, setMethod] = useState<(typeof PAY_METHODS)[number]>("qris");
  const [agreed, setAgreed] = useState(false);

  if (full) {
    return (
      <div className="stack">
        <p>{t("programs.waitlistBody", { n: p.waitlist })}</p>
        <button type="button" className="btn btn-secondary" onClick={onConfirm}>
          {t("programs.joinWaitlist")}
        </button>
      </div>
    );
  }

  return (
    <div className="stack">
      <ListingDetails info={p} kind="program" refId={p.id} alt={p.name} />
      <dl className="kv">
        <dt>{t("programs.termFee")}</dt>
        <dd>{formatIdr(p.fee, locale)}</dd>
        {started ? (
          <>
            <dt>{t("programs.sessionsLeft")}</dt>
            <dd>
              {p.totalSessions - p.sessionsHeld} / {p.totalSessions}
            </dd>
          </>
        ) : null}
        <dt>{t("programs.youPay")}</dt>
        <dd className="total">{formatIdr(due, locale)}</dd>
      </dl>
      {started ? <p className="hint">{t("programs.proRataHint")}</p> : null}
      <div className="field">
        <label htmlFor="enrol-method">{t("book.method")}</label>
        <select id="enrol-method" className="select" value={method} onChange={(e) => setMethod(e.target.value as (typeof PAY_METHODS)[number])}>
          {PAY_METHODS.map((m) => (
            <option key={m} value={m}>
              {t(`payMethods.${m}`)}
            </option>
          ))}
        </select>
      </div>
      <TermsConsent terms={p.terms} checked={agreed} onChange={setAgreed} id={`agree-${p.id}`} />
      <button type="button" className="btn btn-primary" onClick={onConfirm} disabled={paying || (Boolean(p.terms) && !agreed)}>
        {paying ? t("book.paying") : t("book.payAmount", { amount: formatIdr(due, locale) })}
      </button>
    </div>
  );
}
