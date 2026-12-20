"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { PhotoButton, PhotoCover } from "./entity-photos";
import { COACH_ME, PROTOTYPE_NOW, courtById, players, playerById, venueById, type Clinic } from "@/lib/data";
import { formatDay, formatTime, formatTzName } from "@/lib/format";
import { saveInvites, useClinics, useInvites } from "@/lib/store";
import { Dialog } from "./dialog";
import { EmptyState } from "./states";

/** The coach's own clinics: who is in, how many seats are left, and invites. */
export function CoachClinics() {
  const { t, locale } = useI18n();
  const params = useSearchParams();
  const createdId = params.get("created");
  const mine = useClinics().filter((c) => c.coachId === COACH_ME && c.end > PROTOTYPE_NOW);
  const invites = useInvites();
  const [inviting, setInviting] = useState<Clinic | null>(null);
  const [status, setStatus] = useState("");
  const created = mine.find((c) => c.id === createdId);

  const copyLink = async (c: Clinic) => {
    const link = window.location.href.replace(/\/coach\/clinics.*$/, `/player/academy/clinics?clinic=${c.id}`);
    try {
      await navigator.clipboard.writeText(link);
      setStatus(t("clinic.copied"));
    } catch {
      setStatus(t("clinic.copyFailed", { link }));
    }
  };

  return (
    <div className="stack-lg">
      {created ? (
        <p className="notice" role="status">
          {t("clinic.created", { venue: venueById(created.venueId)?.name ?? "", court: courtById(created.courtId)?.name ?? "" })}
        </p>
      ) : null}
      {status ? (
        <p className="notice" role="status">
          {status}
        </p>
      ) : null}

      {mine.length === 0 ? (
        <EmptyState
          title={t("clinic.noneTitle")}
          body={t("clinic.noneBody")}
          action={
            <Link href={`/${locale}/coach/clinics/new`} className="btn btn-primary btn-small">
              {t("clinic.create")}
            </Link>
          }
        />
      ) : (
        <ul className="list clinic-list">
          {mine.map((c) => {
            const venue = venueById(c.venueId)!;
            const invited = invites.find((i) => i.id === c.id)?.playerIds ?? [];
            const left = c.seats - c.joined.length;
            return (
              <li key={c.id} className="clinic-row">
                <div className="stack-sm">
                  <PhotoCover kind="clinic" refId={c.id} alt={t(`skills.${c.focus}`)} />
                  <p className="num" style={{ fontSize: "1.2rem" }}>
                    {formatDay(c.start, venue.timezone, locale)}, {formatTime(c.start, venue.timezone, locale)}–
                    {formatTime(c.end, venue.timezone, locale)} {formatTzName(venue.timezone, locale)}
                  </p>
                  {c.title ? <h3 className="h3">{c.title}</h3> : null}
                  <h3 className={c.title ? "small" : "h3"}>
                    {t(`skills.${c.focus}`)} · {c.level ? t("clinic.forLevel", { level: t(`levels.${c.level}`) }) : t("clinic.anyLevel")}
                  </h3>
                  <p className="small muted">
                    {venue.name}, {t("common.court")} {courtById(c.courtId)?.name}
                  </p>
                  <div className="seats">
                    <div className="bar" aria-hidden="true">
                      <span style={{ width: `${(Math.min(c.joined.length, c.seats) / c.seats) * 100}%` }} />
                    </div>
                    <span className="small">{t("clinic.seats", { joined: c.joined.length, seats: c.seats })}</span>
                  </div>
                  <p className="small muted">
                    {c.joined.length
                      ? c.joined.map((id) => playerById(id)?.name ?? id).join(", ")
                      : t("clinic.nobodyYet")}
                    {invited.length ? ` · ${t("clinic.invitedCount", { n: invited.length })}` : ""}
                  </p>
                </div>
                <div className="clinic-action">
                  <button type="button" className="btn btn-secondary btn-small" disabled={left <= 0} onClick={() => setInviting(c)}>
                    {left <= 0 ? t("clinic.full") : t("clinic.invite")}
                  </button>
                  <button type="button" className="btn btn-ghost btn-small" onClick={() => copyLink(c)}>
                    {t("clinic.copyLink")}
                  </button>
                  <PhotoButton kind="clinic" refId={c.id} label={`${t(`skills.${c.focus}`)}, ${formatDay(c.start, venue.timezone, locale)}`} />
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog
        open={inviting !== null}
        onClose={() => setInviting(null)}
        title={inviting ? t("clinic.inviteTitle", { time: formatTime(inviting.start, venueById(inviting.venueId)!.timezone, locale) }) : ""}
      >
        {inviting ? (
          <InviteForm
            clinic={inviting}
            initial={invites.find((i) => i.id === inviting.id)?.playerIds ?? []}
            onSaved={(n) => {
              setInviting(null);
              setStatus(t("clinic.inviteSaved", { n }));
            }}
          />
        ) : null}
      </Dialog>
    </div>
  );
}

function InviteForm({ clinic, initial, onSaved }: { clinic: Clinic; initial: string[]; onSaved: (n: number) => void }) {
  const { t } = useI18n();
  const [picked, setPicked] = useState<string[]>(initial);
  // Players who play at this venue are the likely invitees; the real app also searches all players.
  const candidates = players.filter((p) => p.homeVenueIds.includes(clinic.venueId) || clinic.joined.includes(p.id));
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        saveInvites(clinic.id, picked);
        onSaved(picked.length);
      }}
    >
      <p className="hint">{t("clinic.inviteHint", { left: clinic.seats - clinic.joined.length })}</p>
      <fieldset className="stack-sm">
        <legend className="sr-only">{t("clinic.invite")}</legend>
        {candidates.map((p) => {
          const inAlready = clinic.joined.includes(p.id);
          return (
            <label key={p.id} className="check-row" htmlFor={`inv-${p.id}`}>
              <input
                id={`inv-${p.id}`}
                type="checkbox"
                disabled={inAlready}
                checked={inAlready || picked.includes(p.id)}
                onChange={(e) => setPicked((cur) => (e.target.checked ? [...cur, p.id] : cur.filter((x) => x !== p.id)))}
              />
              <span>
                {p.name}
                {inAlready ? <span className="muted small"> · {t("clinic.alreadyIn")}</span> : null}
              </span>
            </label>
          );
        })}
      </fieldset>
      <button type="submit" className="btn btn-primary">
        {t("clinic.inviteSave")}
      </button>
    </form>
  );
}
