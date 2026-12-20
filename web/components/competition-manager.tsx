"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useI18n } from "@/i18n/client";
import { COACH_ME, ME, coachById, courtsOf, nextDays, playerById, players, venueById } from "@/lib/data";
import { formatDay, formatIdr, formatRating, formatTime } from "@/lib/format";
import type { SetScore } from "@/lib/rules";
import { addScheduleItem, bookingCode, deleteTournament, saveTournament, useMyArea, useTournament, useTournaments } from "@/lib/store";
import {
  BYE,
  averageRating,
  canDraw,
  champion,
  courtCost,
  draw,
  eligible,
  entryIncome,
  groupTeamIds,
  isBye,
  isFinished,
  isPlayable,
  minEntries,
  resolve,
  schedule,
  table,
  validateScore,
  winnerOf,
  type EntrantPlayer,
  type Format,
  type Source,
  type TMatch,
  type Tournament,
} from "@/lib/tournament";
import { DateStrip } from "./date-strip";
import { Dialog } from "./dialog";
import { PhotoButton, PhotoCover } from "./entity-photos";
import { EmptyState } from "./states";

export type OrganiserRole = "player" | "coach";
const organiserId = (role: OrganiserRole) => (role === "coach" ? COACH_ME : ME);
const GROUP_LETTERS = "ABCDEFGH";
const RATING_STEPS = [100, 150, 200, 250, 300, 350, 400, 450, 500];
const MAX_ENTRY_CHOICES = [4, 6, 8, 12, 16, 24, 32];

function useNames() {
  const { t } = useI18n();
  const person = (p: EntrantPlayer) => (p.playerId === ME ? t("book.you") : p.name);
  const teamName = (tour: Tournament, id: string | null) => {
    if (!id) return null;
    if (id === BYE) return t("cm.bye");
    const team = tour.teams.find((x) => x.id === id);
    return team ? team.players.map(person).join(" & ") : id;
  };
  return { person, teamName };
}

function useStageLabel() {
  const { t } = useI18n();
  return (m: TMatch) => {
    if (m.stage === "league") return t("cm.stage.round", { n: m.round });
    if (m.stage === "group") return t("cm.stage.group", { g: GROUP_LETTERS[m.group ?? 0] });
    if (m.third) return t("cm.stage.third");
    if (m.round === 0) return t("cm.stage.final");
    if (m.round === 1) return t("cm.stage.semi");
    if (m.round === 2) return t("cm.stage.quarter");
    return t("cm.stage.last", { n: 2 ** (m.round + 1) });
  };
}

/* ---------- Hub: competitions I run, and open ones I can enter ---------- */

export function CompetitionHub({ role }: { role: OrganiserRole }) {
  const { t, locale } = useI18n();
  const all = useTournaments();
  const me = organiserId(role);
  const mine = all.filter((x) => x.organiser.role === role && x.organiser.id === me);
  const open = role === "player" ? all.filter((x) => x.status === "registration" && !(x.organiser.role === "player" && x.organiser.id === ME)) : [];
  const base = `/${locale}/${role}/competitions`;

  return (
    <div className="stack-xl">
      <section className="stack" aria-labelledby="cm-mine-heading">
        <div className="row-between">
          <h2 id="cm-mine-heading" className="h2">
            {t("cm.mine")}
          </h2>
          <Link href={`${base}/new`} className="btn btn-primary btn-small">
            {t("cm.create")}
          </Link>
        </div>
        {mine.length === 0 ? (
          <EmptyState title={t("cm.mineEmptyTitle")} body={t("cm.mineEmptyBody")} />
        ) : (
          <ul className="cm-cards">
            {mine.map((x) => (
              <CompetitionCard key={x.id} tour={x} href={`${base}/manage?id=${x.id}`} />
            ))}
          </ul>
        )}
      </section>
      {role === "player" ? (
        <section className="stack" aria-labelledby="cm-open-heading">
          <h2 id="cm-open-heading" className="h2">
            {t("cm.openTitle")}
          </h2>
          {open.length === 0 ? (
            <EmptyState title={t("cm.openEmptyTitle")} body={t("cm.openEmptyBody")} />
          ) : (
            <ul className="cm-cards">
              {open.map((x) => (
                <CompetitionCard key={x.id} tour={x} href={`${base}/manage?id=${x.id}`} showOrganiser />
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </div>
  );
}

function organiserName(tour: Tournament): string {
  return tour.organiser.role === "coach" ? (coachById(tour.organiser.id)?.name ?? "") : (playerById(tour.organiser.id)?.name ?? "");
}

function CompetitionCard({ tour, href, showOrganiser }: { tour: Tournament; href: string; showOrganiser?: boolean }) {
  const { t, locale } = useI18n();
  const venue = venueById(tour.venueId)!;
  const iAmIn = tour.entries.some((e) => e.players.some((p) => p.playerId === ME));
  return (
    <li className="cm-card">
      <PhotoCover kind="competition" refId={tour.id} alt={tour.name} />
      <div className="row" style={{ gap: "var(--s2)" }}>
        <span className={`tag ${tour.status === "registration" ? "tag-court" : ""}`}>{t(`cm.status.${tour.status}`)}</span>
        <span className="tag">{t(`cm.format.${tour.format}`)}</span>
        {iAmIn ? <span className="tag tag-solid">{t("cm.registered")}</span> : null}
      </div>
      <h3 className="h3">{tour.name}</h3>
      <p className="small muted">
        {formatDay(`${tour.startDate}T05:00:00Z`, venue.timezone, locale)} · {venue.name}
        {showOrganiser ? ` · ${t("cm.by", { name: organiserName(tour) })}` : ""}
      </p>
      <p className="small">
        {t(`cm.entryCount.${tour.entryMode}`, { n: tour.entries.length, max: tour.maxEntries })} ·{" "}
        {tour.entryFee ? t(`cm.feePer.${tour.entryMode}`, { amount: formatIdr(tour.entryFee, locale) }) : t("cm.free")}
        {tour.ratingMin !== null || tour.ratingMax !== null
          ? ` · ${t("cm.ratingRange", { min: formatRating(tour.ratingMin ?? 0, locale), max: formatRating(tour.ratingMax ?? 500, locale) })}`
          : ""}
      </p>
      <div>
        <Link href={href} className="btn btn-secondary btn-small">
          {t("cm.openCard")}
        </Link>
      </div>
    </li>
  );
}

/* ---------- Create ---------- */

export function CompetitionForm({ role }: { role: OrganiserRole }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const { venueIds: nearIds } = useMyArea();
  const venueChoices = role === "coach" ? (coachById(COACH_ME)?.venueIds ?? []) : nearIds;
  const days = nextDays(14);
  const [name, setName] = useState("");
  const [venueId, setVenueId] = useState(venueChoices[0] ?? "a");
  const [entryMode, setEntryMode] = useState<"team" | "individual">("team");
  const [format, setFormat] = useState<Format>("groups");
  const [groupCount, setGroupCount] = useState(2);
  const [advance, setAdvance] = useState(2);
  const [thirdPlace, setThirdPlace] = useState(true);
  const [setsFormat, setSetsFormat] = useState<"best3" | "one">("one");
  const [ratingMin, setRatingMin] = useState("");
  const [ratingMax, setRatingMax] = useState("");
  const [maxEntries, setMaxEntries] = useState(8);
  const [fee, setFee] = useState("200000");
  const [date, setDate] = useState(days[6]);
  const [startHour, setStartHour] = useState(8);
  const [minutes, setMinutes] = useState(60);
  const [courts, setCourts] = useState(2);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const venue = venueById(venueId)!;
  const courtCount = courtsOf(venueId).length;
  const hours: number[] = [];
  for (let h = venue.openHour; h + minutes / 60 <= venue.closeHour; h++) hours.push(h);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    const trimmed = name.trim();
    if (trimmed.length < 3 || trimmed.length > 60) next.name = t("cm.errors.name");
    const feeNum = Number(fee.replace(/\D/g, ""));
    if (fee.trim() === "" || !Number.isInteger(feeNum) || feeNum < 0) next.fee = t("cm.errors.fee");
    const min = ratingMin ? Number(ratingMin) : null;
    const max = ratingMax ? Number(ratingMax) : null;
    if (min !== null && max !== null && min > max) next.rating = t("cm.errors.rating");
    const minTeams = minEntries({ format, groupCount, entryMode });
    if (maxEntries < minTeams) next.max = t("cm.errors.max", { n: minTeams });
    setErrors(next);
    if (Object.keys(next).length) return;
    const id = `cm-${bookingCode().toLowerCase()}`;
    saveTournament({
      id,
      name: trimmed,
      organiser: { role, id: organiserId(role) },
      venueId,
      format,
      entryMode,
      setsFormat,
      groupCount: format === "groups" ? groupCount : 1,
      advancePerGroup: format === "groups" ? advance : 0,
      thirdPlace: format !== "league" && thirdPlace,
      ratingMin: min,
      ratingMax: max,
      maxEntries,
      entryFee: feeNum,
      startDate: date,
      startHour,
      minutes,
      courtsToUse: Math.min(courts, courtCount),
      status: "registration",
      entries: [],
      teams: [],
      matches: [],
    });
    router.push(`/${locale}/${role}/competitions/manage?id=${id}`);
  };

  const err = (k: string) =>
    errors[k] ? (
      <p id={`cm-${k}-err`} className="error-text">
        {errors[k]}
      </p>
    ) : null;

  return (
    <form className="panel stack-lg" onSubmit={submit} noValidate>
      <div className="field">
        <label htmlFor="cm-name">{t("cm.f.name")}</label>
        <input
          id="cm-name"
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t("cm.f.namePlaceholder")}
          aria-invalid={Boolean(errors.name) || undefined}
          aria-describedby={errors.name ? "cm-name-err" : undefined}
        />
        {err("name")}
      </div>
      <div className="field">
        <label htmlFor="cm-venue">{t("calendar.venue")}</label>
        <select id="cm-venue" className="select" value={venueId} onChange={(e) => setVenueId(e.target.value)}>
          {venueChoices.map((id) => (
            <option key={id} value={id}>
              {venueById(id)?.name}
            </option>
          ))}
        </select>
      </div>

      <fieldset className="stack-sm">
        <legend>{t("cm.f.entryMode")}</legend>
        <div className="chips">
          {(["team", "individual"] as const).map((k) => (
            <button key={k} type="button" className="chip" aria-pressed={k === entryMode} onClick={() => setEntryMode(k)}>
              {t(`cm.entryMode.${k}`)}
            </button>
          ))}
        </div>
        <p className="hint">{t(`cm.entryModeHint.${entryMode}`)}</p>
      </fieldset>

      <fieldset className="stack-sm">
        <legend>{t("cm.f.format")}</legend>
        <div className="chips">
          {(["groups", "knockout", "league"] as const).map((k) => (
            <button key={k} type="button" className="chip" aria-pressed={k === format} onClick={() => setFormat(k)}>
              {t(`cm.format.${k}`)}
            </button>
          ))}
        </div>
        <p className="hint">{t(`cm.formatHint.${format}`)}</p>
      </fieldset>

      {format === "groups" ? (
        <div className="form-grid">
          <div className="field">
            <label htmlFor="cm-groups">{t("cm.f.groups")}</label>
            <select id="cm-groups" className="select" value={groupCount} onChange={(e) => setGroupCount(Number(e.target.value))}>
              {[2, 4].map((n) => (
                <option key={n} value={n}>
                  {t("cm.f.groupsN", { n })}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="cm-advance">{t("cm.f.advance")}</label>
            <select id="cm-advance" className="select" value={advance} onChange={(e) => setAdvance(Number(e.target.value))}>
              {[1, 2].map((n) => (
                <option key={n} value={n}>
                  {t("cm.f.advanceN", { n })}
                </option>
              ))}
            </select>
          </div>
        </div>
      ) : null}
      {format !== "league" ? (
        <label className="check-row" htmlFor="cm-third">
          <input id="cm-third" type="checkbox" checked={thirdPlace} onChange={(e) => setThirdPlace(e.target.checked)} />
          {t("cm.f.third")}
        </label>
      ) : null}

      <fieldset className="stack-sm">
        <legend>{t("cm.f.sets")}</legend>
        <div className="chips">
          {(["one", "best3"] as const).map((k) => (
            <button key={k} type="button" className="chip" aria-pressed={k === setsFormat} onClick={() => setSetsFormat(k)}>
              {t(`cm.sets.${k}`)}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="form-grid">
        <div className="field">
          <label htmlFor="cm-rmin">{t("cm.f.ratingMin")}</label>
          <select id="cm-rmin" className="select" value={ratingMin} onChange={(e) => setRatingMin(e.target.value)} aria-invalid={Boolean(errors.rating) || undefined}>
            <option value="">{t("cm.f.noLimit")}</option>
            {RATING_STEPS.map((r) => (
              <option key={r} value={r}>
                {formatRating(r, locale)}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="cm-rmax">{t("cm.f.ratingMax")}</label>
          <select id="cm-rmax" className="select" value={ratingMax} onChange={(e) => setRatingMax(e.target.value)} aria-invalid={Boolean(errors.rating) || undefined}>
            <option value="">{t("cm.f.noLimit")}</option>
            {RATING_STEPS.map((r) => (
              <option key={r} value={r}>
                {formatRating(r, locale)}
              </option>
            ))}
          </select>
        </div>
      </div>
      {err("rating")}

      <div className="form-grid">
        <div className="field">
          <label htmlFor="cm-max">{t(`cm.f.max.${entryMode}`)}</label>
          <select id="cm-max" className="select" value={maxEntries} onChange={(e) => setMaxEntries(Number(e.target.value))} aria-invalid={Boolean(errors.max) || undefined} aria-describedby={errors.max ? "cm-max-err" : undefined}>
            {MAX_ENTRY_CHOICES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
          {err("max")}
        </div>
        <div className="field">
          <label htmlFor="cm-fee">{t(`cm.f.fee.${entryMode}`)}</label>
          <input id="cm-fee" className="input num" inputMode="numeric" value={fee} onChange={(e) => setFee(e.target.value)} aria-invalid={Boolean(errors.fee) || undefined} aria-describedby={errors.fee ? "cm-fee-err" : "cm-fee-hint"} />
          <p id="cm-fee-hint" className="hint">
            {t("cm.f.feeHint")}
          </p>
          {err("fee")}
        </div>
      </div>

      <fieldset className="stack-sm">
        <legend>{t("cm.f.start")}</legend>
        <DateStrip days={days} value={date} onChange={setDate} label={t("cm.f.start")} timeZone={venue.timezone} />
      </fieldset>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="cm-hour">{t("cm.f.startHour")}</label>
          <select id="cm-hour" className="select" value={startHour} onChange={(e) => setStartHour(Number(e.target.value))}>
            {hours.map((h) => (
              <option key={h} value={h}>
                {String(h).padStart(2, "0")}.00
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="cm-minutes">{t("cm.f.minutes")}</label>
          <select id="cm-minutes" className="select" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
            {[45, 60, 90].map((m) => (
              <option key={m} value={m}>
                {t("common.minutes", { n: m })}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="cm-courts">{t("cm.f.courts")}</label>
          <select id="cm-courts" className="select" value={Math.min(courts, courtCount)} onChange={(e) => setCourts(Number(e.target.value))}>
            {Array.from({ length: courtCount }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
      </div>
      <p className="hint">{t("cm.f.scheduleHint")}</p>
      <div>
        <button type="submit" className="btn btn-primary">
          {t("cm.f.submit")}
        </button>
      </div>
    </form>
  );
}

/* ---------- Manage or view one competition ---------- */

export function CompetitionManager({ role }: { role: OrganiserRole }) {
  const { t, locale } = useI18n();
  const params = useSearchParams();
  const router = useRouter();
  const tour = useTournament(params.get("id"));
  const { teamName } = useNames();
  const [notice, setNotice] = useState("");
  const [drawError, setDrawError] = useState("");
  if (!tour) {
    return (
      <EmptyState
        title={t("cm.notFoundTitle")}
        body={t("cm.notFoundBody")}
        action={
          <Link href={`/${locale}/${role}/competitions`} className="btn btn-ghost btn-small">
            {t("cm.back")}
          </Link>
        }
      />
    );
  }
  const venue = venueById(tour.venueId)!;
  const isOrganiser = tour.organiser.role === role && tour.organiser.id === organiserId(role);
  const champ = tour.status !== "registration" ? champion(tour) : null;

  const runDraw = () => {
    const blocked = canDraw(tour);
    if (blocked) {
      setDrawError(t(`cm.drawErrors.${blocked}`, { n: minEntries(tour) }));
      return;
    }
    const drawn = { ...tour, ...draw(tour), status: "running" as const };
    const { matches, unscheduled } = schedule(drawn);
    const next = { ...drawn, matches };
    saveTournament(next);
    // My own matches with both sides known go into Jadwal.
    for (const m of resolve(next)) {
      if (!m.start || !m.courtId || !isPlayable(m)) continue;
      const mine = [m.a, m.b].some((id) => next.teams.find((x) => x.id === id)?.players.some((p) => p.playerId === ME));
      if (!mine) continue;
      addScheduleItem({
        id: `cm-${next.id}-${m.id}`,
        kind: "match",
        title: `${next.name}: ${teamName(next, m.a)} ${t("common.vs")} ${teamName(next, m.b)}`,
        venueId: next.venueId,
        courtId: m.courtId,
        start: m.start,
        end: new Date(new Date(m.start).getTime() + next.minutes * 60_000).toISOString(),
        amount: 0,
        code: bookingCode(),
      });
    }
    setDrawError("");
    setNotice(unscheduled ? t("cm.drawnSome", { n: unscheduled }) : t("cm.drawn"));
  };

  return (
    <div className="stack-xl">
      <div className="stack">
        <p>
          <Link href={`/${locale}/${role}/competitions`}>{t("cm.back")}</Link>
        </p>
        <PhotoCover kind="competition" refId={tour.id} alt={tour.name} />
        <div className="row" style={{ gap: "var(--s2)" }}>
          <span className={`tag ${tour.status === "registration" ? "tag-court" : ""}`}>{t(`cm.status.${tour.status}`)}</span>
          <span className="tag">{t(`cm.format.${tour.format}`)}</span>
          <span className="tag">{t(`cm.sets.${tour.setsFormat}`)}</span>
        </div>
        <h1 className="display">{tour.name}</h1>
        <p className="muted">
          {venue.name} · {formatDay(`${tour.startDate}T05:00:00Z`, venue.timezone, locale)}, {String(tour.startHour).padStart(2, "0")}.00 ·{" "}
          {t("cm.by", { name: organiserName(tour) })}
        </p>
        {isOrganiser ? (
          <div className="row">
            <PhotoButton kind="competition" refId={tour.id} label={tour.name} />
            <CopyLink id={tour.id} />
          </div>
        ) : null}
      </div>

      {notice ? (
        <p className="notice" role="status">
          {notice}
        </p>
      ) : null}

      {champ ? (
        <div className="court stack-sm cm-champion">
          <p className="label on-court-2">{isFinished(tour) ? t("cm.champion") : t("cm.championSoFar")}</p>
          <p className="big-num" style={{ fontSize: "clamp(2rem, 6vw, 2.8rem)" }}>
            {teamName(tour, champ)}
          </p>
        </div>
      ) : null}

      {tour.status === "registration" ? (
        <Registration tour={tour} isOrganiser={isOrganiser} />
      ) : (
        <Draw tour={tour} canScore={isOrganiser} />
      )}

      {isOrganiser ? (
        <section className="panel stack" aria-labelledby="cm-admin-heading">
          <h2 id="cm-admin-heading" className="h2">
            {t("cm.admin")}
          </h2>
          <dl className="kv">
            <dt>{t("cm.income")}</dt>
            <dd className="num">{formatIdr(entryIncome(tour), locale)}</dd>
            <dt>{t("cm.courtCost")}</dt>
            <dd className="num">{tour.status === "registration" ? t("cm.afterDraw") : formatIdr(courtCost(tour), locale)}</dd>
            {tour.status !== "registration" ? (
              <>
                <dt>{entryIncome(tour) >= courtCost(tour) ? t("cm.balance") : t("cm.shortfall")}</dt>
                <dd className="num total">{formatIdr(Math.abs(entryIncome(tour) - courtCost(tour)), locale)}</dd>
              </>
            ) : null}
          </dl>
          {tour.status === "registration" ? (
            <div className="stack-sm">
              <p className="small">{t("cm.drawHint", { n: minEntries(tour) })}</p>
              {drawError ? (
                <p className="error-text" role="alert">
                  {drawError}
                </p>
              ) : null}
              <div className="row">
                <button type="button" className="btn btn-primary" onClick={runDraw}>
                  {t("cm.draw")}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    deleteTournament(tour.id);
                    router.push(`/${locale}/${role}/competitions`);
                  }}
                >
                  {t("cm.delete")}
                </button>
              </div>
            </div>
          ) : tour.status === "running" && isFinished(tour) ? (
            <div>
              <button type="button" className="btn btn-primary" onClick={() => saveTournament({ ...tour, status: "finished" })}>
                {t("cm.finish")}
              </button>
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}

function CopyLink({ id }: { id: string }) {
  const { t, locale } = useI18n();
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-ghost btn-small"
      onClick={async () => {
        const url = `${window.location.origin}${window.location.pathname.split(`/${locale}/`)[0]}/${locale}/player/competitions/manage?id=${id}`;
        try {
          await navigator.clipboard.writeText(url);
          setCopied(true);
        } catch {
          setCopied(false);
        }
      }}
    >
      {copied ? t("cm.copied") : t("cm.copyLink")}
    </button>
  );
}

/* ---------- Registration ---------- */

function Registration({ tour, isOrganiser }: { tour: Tournament; isOrganiser: boolean }) {
  const { t, locale } = useI18n();
  const { person } = useNames();
  const me = playerById(ME)!;
  const myEntry = tour.entries.find((e) => e.players.some((p) => p.playerId === ME));
  const full = tour.entries.length >= tour.maxEntries;
  const [joining, setJoining] = useState(false);
  const [adding, setAdding] = useState(false);
  const seeded = [...tour.entries].sort((a, b) => (averageRating(b.players) ?? -1) - (averageRating(a.players) ?? -1));
  const canSelfEnter = !isOrganiser || tour.organiser.role === "player";

  return (
    <section className="stack" aria-labelledby="cm-entries-heading">
      <div className="row-between">
        <h2 id="cm-entries-heading" className="h2">
          {t(`cm.entryCount.${tour.entryMode}`, { n: tour.entries.length, max: tour.maxEntries })}
        </h2>
        <div className="row">
          {isOrganiser ? (
            <button type="button" className="btn btn-ghost btn-small" disabled={full} onClick={() => setAdding(true)}>
              {t("cm.addEntry")}
            </button>
          ) : null}
          {canSelfEnter && !myEntry ? (
            <button type="button" className="btn btn-primary btn-small" disabled={full} onClick={() => setJoining(true)}>
              {full ? t("cm.full") : t("cm.enter")}
            </button>
          ) : null}
        </div>
      </div>
      {tour.ratingMin !== null || tour.ratingMax !== null ? (
        <p className="small muted">
          {t("cm.ratingRule", { min: formatRating(tour.ratingMin ?? 0, locale), max: formatRating(tour.ratingMax ?? 500, locale), mine: formatRating(me.rating, locale) })}
        </p>
      ) : null}
      {seeded.length === 0 ? (
        <EmptyState title={t("cm.noEntriesTitle")} body={t("cm.noEntriesBody")} />
      ) : (
        <ol className="list cm-entries">
          {seeded.map((e) => {
            const rating = averageRating(e.players);
            const isMine = e.players.some((p) => p.playerId === ME);
            return (
              <li key={e.id} className="row-between">
                <div>
                  <p className="h3">{e.players.map(person).join(" & ")}</p>
                  <p className="small muted">
                    {rating !== null ? t("cm.avgRating", { rating: formatRating(rating, locale) }) : t("cm.noRating")}
                    {e.players.some((p) => !p.playerId) ? ` · ${t("cm.guest")}` : ""}
                  </p>
                </div>
                <div className="row">
                  {tour.entryFee ? <span className={`tag ${e.paid ? "tag-court" : ""}`}>{e.paid ? t("cm.paid") : t("cm.unpaid")}</span> : null}
                  {isOrganiser || isMine ? (
                    <button
                      type="button"
                      className="btn btn-ghost btn-small"
                      onClick={() => saveTournament({ ...tour, entries: tour.entries.filter((x) => x.id !== e.id) })}
                    >
                      {isMine ? t("cm.withdraw") : t("cm.removeEntry")}
                    </button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {myEntry && tour.entryFee ? <p className="hint">{t("cm.refundHint")}</p> : null}
      <Dialog open={joining} onClose={() => setJoining(false)} title={t("cm.enterTitle", { name: tour.name })}>
        {joining ? <EnterForm tour={tour} onDone={() => setJoining(false)} /> : null}
      </Dialog>
      <Dialog open={adding} onClose={() => setAdding(false)} title={t("cm.addEntry")}>
        {adding ? <AddEntryForm tour={tour} onDone={() => setAdding(false)} /> : null}
      </Dialog>
    </section>
  );
}

const asEntrant = (id: string): EntrantPlayer => ({ playerId: id, name: playerById(id)?.name ?? id, rating: playerById(id)?.rating ?? null });
const takenIds = (tour: Tournament) => new Set(tour.entries.flatMap((e) => e.players.map((p) => p.playerId).filter(Boolean) as string[]));

function EnterForm({ tour, onDone }: { tour: Tournament; onDone: () => void }) {
  const { t, locale } = useI18n();
  const taken = takenIds(tour);
  const partners = players.filter((p) => p.id !== ME && !taken.has(p.id));
  const [partner, setPartner] = useState(partners[0]?.id ?? "");
  const entrants = tour.entryMode === "team" ? [asEntrant(ME), ...(partner ? [asEntrant(partner)] : [])] : [asEntrant(ME)];
  const rating = averageRating(entrants);
  const ok = eligible(tour, rating) && entrants.length === (tour.entryMode === "team" ? 2 : 1);
  return (
    <div className="stack">
      {tour.entryMode === "team" ? (
        <div className="field">
          <label htmlFor="cm-partner">{t("sparring.partner")}</label>
          <select id="cm-partner" className="select" value={partner} onChange={(e) => setPartner(e.target.value)}>
            {partners.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {formatRating(p.rating, locale)}
              </option>
            ))}
          </select>
        </div>
      ) : null}
      <dl className="kv">
        <dt>{tour.entryMode === "team" ? t("cm.teamRating") : t("common.rating")}</dt>
        <dd>{rating !== null ? formatRating(rating, locale) : "–"}</dd>
        <dt>{t(`cm.f.fee.${tour.entryMode}`)}</dt>
        <dd className="total">{tour.entryFee ? formatIdr(tour.entryFee, locale) : t("cm.free")}</dd>
      </dl>
      {!ok ? (
        <p className="error-text" role="alert">
          {t("cm.notEligible")}
        </p>
      ) : null}
      <button
        type="button"
        className="btn btn-primary"
        disabled={!ok}
        onClick={() => {
          saveTournament({ ...tour, entries: [...tour.entries, { id: `e-${bookingCode().toLowerCase()}`, players: entrants, paid: true }] });
          onDone();
        }}
      >
        {tour.entryFee ? t("cm.payEnter", { amount: formatIdr(tour.entryFee, locale) }) : t("cm.enter")}
      </button>
    </div>
  );
}

/** Organiser adds an entry: app players, or a guest by name for someone without the app. */
function AddEntryForm({ tour, onDone }: { tour: Tournament; onDone: () => void }) {
  const { t, locale } = useI18n();
  const size = tour.entryMode === "team" ? 2 : 1;
  const taken = takenIds(tour);
  const free = players.filter((p) => !taken.has(p.id));
  const [picks, setPicks] = useState<string[]>(Array.from({ length: size }, () => ""));
  const [guests, setGuests] = useState<string[]>(Array.from({ length: size }, () => ""));
  const [paid, setPaid] = useState(false);
  const [error, setError] = useState("");
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        const entrants: EntrantPlayer[] = [];
        for (let i = 0; i < size; i++) {
          if (picks[i] === "guest") {
            const nm = guests[i].trim();
            if (nm.length < 2) {
              setError(t("cm.errors.guest"));
              return;
            }
            entrants.push({ name: nm, rating: null });
          } else if (picks[i]) entrants.push(asEntrant(picks[i]));
        }
        const ids = entrants.map((p) => p.playerId).filter(Boolean);
        if (entrants.length !== size || new Set(ids).size !== ids.length) {
          setError(t("cm.errors.pick", { n: size }));
          return;
        }
        saveTournament({ ...tour, entries: [...tour.entries, { id: `e-${bookingCode().toLowerCase()}`, players: entrants, paid: paid || tour.entryFee === 0 }] });
        onDone();
      }}
    >
      {Array.from({ length: size }, (_, i) => (
        <div key={i} className="stack-sm">
          <div className="field">
            <label htmlFor={`cm-pick-${i}`}>{t("cm.playerN", { n: i + 1 })}</label>
            <select
              id={`cm-pick-${i}`}
              className="select"
              value={picks[i]}
              onChange={(e) => setPicks((p) => p.map((x, j) => (j === i ? e.target.value : x)))}
            >
              <option value="">{t("cm.choose")}</option>
              {free.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {formatRating(p.rating, locale)}
                </option>
              ))}
              <option value="guest">{t("cm.guestOption")}</option>
            </select>
          </div>
          {picks[i] === "guest" ? (
            <div className="field">
              <label htmlFor={`cm-guest-${i}`}>{t("cm.guestName")}</label>
              <input
                id={`cm-guest-${i}`}
                className="input"
                value={guests[i]}
                onChange={(e) => setGuests((g) => g.map((x, j) => (j === i ? e.target.value : x)))}
              />
            </div>
          ) : null}
        </div>
      ))}
      {tour.entryFee ? (
        <label className="check-row" htmlFor="cm-paid">
          <input id="cm-paid" type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} />
          {t("cm.paidCash", { amount: formatIdr(tour.entryFee, locale) })}
        </label>
      ) : null}
      {error ? (
        <p className="error-text" role="alert">
          {error}
        </p>
      ) : null}
      <button type="submit" className="btn btn-primary">
        {t("cm.addEntry")}
      </button>
    </form>
  );
}

/* ---------- After the draw: groups, bracket, schedule, scores ---------- */

function Draw({ tour, canScore }: { tour: Tournament; canScore: boolean }) {
  const { t, locale } = useI18n();
  const { teamName } = useNames();
  const stage = useStageLabel();
  const venue = venueById(tour.venueId)!;
  const resolved = resolve(tour);
  const [scoring, setScoring] = useState<TMatch | null>(null);
  const number = new Map(tour.matches.map((m, i) => [m.id, i + 1]));
  const sourceLabel = (src?: Source) => {
    if (!src) return t("cm.tbd");
    if (src.kind === "group") return t("cm.src.group", { place: src.place, g: GROUP_LETTERS[src.group] });
    if (src.kind === "winner") return t("cm.src.winner", { n: number.get(src.match) ?? 0 });
    if (src.kind === "loser") return t("cm.src.loser", { n: number.get(src.match) ?? 0 });
    return t("cm.tbd");
  };
  const myTeamIds = new Set(tour.teams.filter((x) => x.players.some((p) => p.playerId === ME)).map((x) => x.id));

  const tables = tour.format === "league" ? [{ key: "league", title: t("cm.table"), ids: tour.teams.map((x) => x.id), ms: resolved.filter((m) => m.stage === "league"), advance: 1 }] :
    tour.format === "groups"
      ? Array.from({ length: tour.groupCount }, (_, g) => ({
          key: `g${g}`,
          title: t("cm.stage.group", { g: GROUP_LETTERS[g] }),
          ids: groupTeamIds(tour, g),
          ms: resolved.filter((m) => m.stage === "group" && m.group === g),
          advance: tour.advancePerGroup,
        }))
      : [];

  const koRounds = [...new Set(resolved.filter((m) => m.stage === "ko").map((m) => m.round))].sort((a, b) => b - a);
  const played = (m: TMatch) => Boolean(winnerOf(m, tour.setsFormat));
  const scheduleList = resolved.filter((m) => !isBye(m)).sort((a, b) => (a.start ?? "~").localeCompare(b.start ?? "~"));

  const side = (m: TMatch, which: "a" | "b") => {
    const id = which === "a" ? m.a : m.b;
    const name = id ? teamName(tour, id) : sourceLabel(which === "a" ? m.srcA : m.srcB);
    const w = winnerOf(m, tour.setsFormat);
    const games = m.sets?.map((s) => (which === "a" ? s.a : s.b));
    return (
      <div className="cm-side" data-won={w === which || undefined} data-mine={(id && myTeamIds.has(id)) || undefined}>
        <span className={id ? "" : "muted"}>{name}</span>
        <span className="num">{m.walkover ? (w === which ? t("cm.wo") : "") : games?.join(" ")}</span>
      </div>
    );
  };

  return (
    <div className="stack-xl">
      {tables.map((tb) => {
        const rows = table(tb.ids, tb.ms, tour.setsFormat, tour.teams);
        return (
          <section key={tb.key} className="stack-sm" aria-labelledby={`${tb.key}-h`}>
            <h2 id={`${tb.key}-h`} className="h2">
              {tb.title}
            </h2>
            <div className="table-wrap" tabIndex={0} role="region" aria-labelledby={`${tb.key}-h`}>
              <table className="table standings">
                <thead>
                  <tr>
                    <th scope="col">#</th>
                    <th scope="col">{t("competitions.col.team")}</th>
                    <th scope="col" className="right">
                      <abbr title={t("competitions.col.playedLong")}>{t("competitions.col.played")}</abbr>
                    </th>
                    <th scope="col" className="right">
                      <abbr title={t("competitions.col.wonLong")}>{t("competitions.col.won")}</abbr>
                    </th>
                    <th scope="col" className="right">{t("competitions.col.sets")}</th>
                    <th scope="col" className="right">{t("competitions.col.points")}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={r.teamId} data-mine={myTeamIds.has(r.teamId) || undefined}>
                      <td className="num">
                        {i + 1}
                        {tour.format === "groups" && i < tb.advance ? <span className="sr-only"> {t("cm.advances")}</span> : null}
                      </td>
                      <th scope="row">
                        {teamName(tour, r.teamId)}
                        {tour.format === "groups" && i < tb.advance ? <span className="tag tag-court cm-q">{t("cm.advancesShort")}</span> : null}
                      </th>
                      <td className="right num">{r.played}</td>
                      <td className="right num">{r.won}</td>
                      <td className="right num">{r.setDiff > 0 ? `+${r.setDiff}` : r.setDiff < 0 ? `−${-r.setDiff}` : "0"}</td>
                      <td className="right num">
                        <strong>{r.points}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}

      {koRounds.length ? (
        <section className="stack-sm" aria-labelledby="cm-bracket-h">
          <h2 id="cm-bracket-h" className="h2">
            {t("cm.bracket")}
          </h2>
          <div className="cm-bracket" tabIndex={0} role="region" aria-labelledby="cm-bracket-h">
            {koRounds.map((r) => {
              const ms = resolved.filter((m) => m.stage === "ko" && m.round === r);
              return (
                <div key={r} className="cm-round">
                  <h3 className="label muted">{stage(ms.find((m) => !m.third) ?? ms[0])}</h3>
                  <ol className="cm-round-list">
                    {ms.map((m) => (
                      <li key={m.id} className="cm-match" data-third={m.third || undefined}>
                        <p className="small muted">
                          #{number.get(m.id)}
                          {m.third ? ` · ${stage(m)}` : ""}
                          {isBye(m) ? ` · ${t("cm.bye")}` : m.start ? ` · ${formatDay(m.start, venue.timezone, locale)} ${formatTime(m.start, venue.timezone, locale)}` : ""}
                        </p>
                        {side(m, "a")}
                        {side(m, "b")}
                      </li>
                    ))}
                  </ol>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      <section className="stack-sm" aria-labelledby="cm-sched-h">
        <h2 id="cm-sched-h" className="h2">
          {t("cm.schedule")}
        </h2>
        <ul className="list">
          {scheduleList.map((m) => (
            <li key={m.id} className="cm-sched-row">
              <div className="stack-sm" style={{ minWidth: 0 }}>
                <p className="small muted">
                  #{number.get(m.id)} · {stage(m)} ·{" "}
                  {m.start
                    ? `${formatDay(m.start, venue.timezone, locale)} ${formatTime(m.start, venue.timezone, locale)} · ${t("common.court")} ${courtsOf(tour.venueId).find((c) => c.id === m.courtId)?.name ?? ""}`
                    : t("cm.noSlot")}
                </p>
                {side(m, "a")}
                {side(m, "b")}
              </div>
              {canScore && isPlayable(m) && tour.status === "running" ? (
                <button type="button" className="btn btn-ghost btn-small" disabled={dependentsPlayed(tour, m.id)} onClick={() => setScoring(m)}>
                  {played(m) ? t("cm.editScore") : t("cm.enterScore")}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
        <p className="hint">{t("cm.tiebreakRule")}</p>
      </section>

      <Dialog open={scoring !== null} onClose={() => setScoring(null)} title={t("cm.scoreTitle")}>
        {scoring ? <ScoreForm tour={tour} match={scoring} onDone={() => setScoring(null)} /> : null}
      </Dialog>
    </div>
  );
}

/** A result can change only while no later match that depends on it has a result. */
function dependentsPlayed(tour: Tournament, id: string): boolean {
  const m = tour.matches.find((x) => x.id === id);
  if (!m) return false;
  const later = tour.matches.filter(
    (x) =>
      x.stage === "ko" &&
      [x.srcA, x.srcB].some(
        (s) => (s?.kind === "winner" || s?.kind === "loser") ? s.match === id : s?.kind === "group" && m.stage === "group" && s.group === m.group,
      ),
  );
  return later.some((x) => x.sets?.length || x.walkover);
}

type SetDraft = { a: string; b: string; ta: string; tb: string };
const emptySet = (): SetDraft => ({ a: "", b: "", ta: "", tb: "" });

function ScoreForm({ tour, match, onDone }: { tour: Tournament; match: TMatch; onDone: () => void }) {
  const { t } = useI18n();
  const { teamName } = useNames();
  const nameA = teamName(tour, match.a) ?? "";
  const nameB = teamName(tour, match.b) ?? "";
  const initial = match.sets?.map((s) => ({ a: String(s.a), b: String(s.b), ta: s.tiebreakA?.toString() ?? "", tb: s.tiebreakB?.toString() ?? "" }));
  const [sets, setSets] = useState<SetDraft[]>(initial ?? (tour.setsFormat === "one" ? [emptySet()] : [emptySet(), emptySet()]));
  const [error, setError] = useState("");

  const save = (patch: Partial<TMatch>) => {
    saveTournament({ ...tour, matches: tour.matches.map((m) => (m.id === match.id ? { ...m, sets: undefined, walkover: undefined, ...patch } : m)) });
    onDone();
  };

  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        const parsed: SetScore[] = sets.map((s) => {
          const v: SetScore = { a: s.a === "" ? NaN : Number(s.a), b: s.b === "" ? NaN : Number(s.b) };
          if (s.ta !== "" || s.tb !== "") {
            v.tiebreakA = Number(s.ta);
            v.tiebreakB = Number(s.tb);
          }
          return v;
        });
        const problem = validateScore(parsed, tour.setsFormat);
        if (problem) {
          setError(t(`cm.scoreErrors.${problem}`));
          return;
        }
        save({ sets: parsed });
      }}
    >
      {sets.map((s, i) => {
        const tie = (s.a === "7" && s.b === "6") || (s.a === "6" && s.b === "7");
        const upd = (k: keyof SetDraft, v: string) => setSets((all) => all.map((x, j) => (j === i ? { ...x, [k]: v.replace(/\D/g, "").slice(0, 2) } : x)));
        return (
          <fieldset key={i} className="stack-sm">
            <legend className="label">{t("score.set", { n: i + 1 })}</legend>
            <div className="form-grid">
              <div className="field">
                <label htmlFor={`cs-${i}-a`}>{nameA}</label>
                <input id={`cs-${i}-a`} className="input num" inputMode="numeric" value={s.a} onChange={(e) => upd("a", e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor={`cs-${i}-b`}>{nameB}</label>
                <input id={`cs-${i}-b`} className="input num" inputMode="numeric" value={s.b} onChange={(e) => upd("b", e.target.value)} />
              </div>
              {tie ? (
                <>
                  <div className="field">
                    <label htmlFor={`cs-${i}-ta`}>{t("score.tiebreakFor", { team: nameA })}</label>
                    <input id={`cs-${i}-ta`} className="input num" inputMode="numeric" value={s.ta} onChange={(e) => upd("ta", e.target.value)} />
                  </div>
                  <div className="field">
                    <label htmlFor={`cs-${i}-tb`}>{t("score.tiebreakFor", { team: nameB })}</label>
                    <input id={`cs-${i}-tb`} className="input num" inputMode="numeric" value={s.tb} onChange={(e) => upd("tb", e.target.value)} />
                  </div>
                </>
              ) : null}
            </div>
          </fieldset>
        );
      })}
      {tour.setsFormat === "best3" ? (
        <div>
          {sets.length < 3 ? (
            <button type="button" className="btn btn-ghost btn-small" onClick={() => setSets((all) => [...all, emptySet()])}>
              {t("score.addThird")}
            </button>
          ) : (
            <button type="button" className="btn btn-ghost btn-small" onClick={() => setSets((all) => all.slice(0, 2))}>
              {t("score.removeThird")}
            </button>
          )}
        </div>
      ) : null}
      <p className="hint">{t(`cm.scoreRules.${tour.setsFormat}`)}</p>
      {error ? (
        <p className="error-text" role="alert">
          {error}
        </p>
      ) : null}
      <button type="submit" className="btn btn-primary">
        {t("cm.saveScore")}
      </button>
      <fieldset className="stack-sm">
        <legend className="label">{t("cm.woTitle")}</legend>
        <p className="hint">{t("cm.woHint")}</p>
        <div className="row">
          <button type="button" className="btn btn-ghost btn-small" onClick={() => save({ walkover: "a" })}>
            {t("cm.woWin", { team: nameA })}
          </button>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => save({ walkover: "b" })}>
            {t("cm.woWin", { team: nameB })}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
