"use client";

import Link from "next/link";
import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { PROTOTYPE_NOW, SKILLS, coaches, programs, venueById, venues, type Skill } from "@/lib/data";
import { useAddedPrograms, useClinics, useMyArea } from "@/lib/store";
import { AreaNote } from "./area-note";
import { EmptyState } from "./states";

/** Find a coach by venue and speciality, then go to their routine classes or clinics. */
export function CoachFinder() {
  const { t, locale } = useI18n();
  const added = useAddedPrograms();
  const clinics = useClinics().filter((c) => c.end > PROTOTYPE_NOW);
  const [venueId, setVenueId] = useState("all");
  const [skill, setSkill] = useState<Skill | "all">("all");
  const allPrograms = [...programs, ...added];
  const { venueIds: nearIds } = useMyArea();

  const list = coaches.filter(
    (c) =>
      c.venueIds.some((v) => nearIds.includes(v)) &&
      (venueId === "all" || c.venueIds.includes(venueId)) && (skill === "all" || c.specialities.includes(skill)),
  );

  return (
    <div className="stack">
      <div className="row" style={{ alignItems: "flex-end", gap: "var(--s4)" }}>
        <div className="field">
          <label htmlFor="cf-venue">{t("clinic.filterVenue")}</label>
          <select id="cf-venue" className="select" value={venueId} onChange={(e) => setVenueId(e.target.value)}>
            <option value="all">{t("clinic.allVenues")}</option>
            {venues.filter((v) => nearIds.includes(v.id)).map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}, {v.area}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="cf-skill">{t("playerAcademy.speciality")}</label>
          <select id="cf-skill" className="select" value={skill} onChange={(e) => setSkill(e.target.value as Skill | "all")}>
            <option value="all">{t("playerAcademy.anySpeciality")}</option>
            {SKILLS.map((s) => (
              <option key={s} value={s}>
                {t(`skills.${s}`)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <AreaNote />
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
            title={t("playerAcademy.noCoachTitle")}
            body={t("playerAcademy.noCoachBody")}
            action={
              <button
                type="button"
                className="btn btn-ghost btn-small"
                onClick={() => {
                  setVenueId("all");
                  setSkill("all");
                }}
              >
                {t("clinic.clearFilters")}
              </button>
            }
          />
        )
      ) : (
        <ul className="list">
          {list.map((c) => {
            const classes = allPrograms.filter((p) => p.coachIds.includes(c.id));
            const upcoming = clinics.filter((x) => x.coachId === c.id);
            return (
              <li key={c.id} className="clinic-row">
                <div className="stack-sm">
                  <p className="row" style={{ gap: "var(--s2)" }}>
                    <span className="h3">{c.name}</span>
                    <span className="tag">{t(`coach.employment.${c.employment}`)}</span>
                  </p>
                  <p className="small">
                    {c.specialities.map((s) => t(`skills.${s as Skill}`)).join(", ")}
                  </p>
                  <p className="small muted">
                    {c.venueIds.map((v) => venueById(v)?.name).join(", ")}
                  </p>
                  <p className="small muted">
                    {t("playerAcademy.offers", { classes: classes.length, clinics: upcoming.length })}
                  </p>
                </div>
                <div className="clinic-action">
                  <Link href={`/${locale}/player/academy/classes?coach=${c.id}`} className="btn btn-secondary btn-small">
                    {t("playerAcademy.seeClasses")}
                  </Link>
                  <Link href={`/${locale}/player/academy/clinics?coach=${c.id}`} className="btn btn-ghost btn-small">
                    {t("playerAcademy.seeClinics")}
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
