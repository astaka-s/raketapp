"use client";

import Link from "next/link";
import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { FilterBar, FilterReset, FilterSelect } from "./filters";
import { Avatar, PersonLink } from "./social";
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
      <FilterBar
        label={t("filters.label")}
        foot={
          <>
            {t(list.length === 1 ? "filters.countCoachesOne" : "filters.countCoaches", { n: list.length })} <AreaNote inline />
          </>
        }
      >
        <FilterSelect
          id="cf-venue"
          label={t("filters.venue")}
          value={venueId}
          defaultValue="all"
          onChange={setVenueId}
          options={[{ value: "all", label: t("filters.all") }, ...venues.filter((v) => nearIds.includes(v.id)).map((v) => ({ value: v.id, label: v.name }))]}
        />
        <FilterSelect
          id="cf-skill"
          label={t("playerAcademy.speciality")}
          value={skill}
          defaultValue="all"
          onChange={setSkill}
          options={[{ value: "all" as Skill | "all", label: t("filters.all") }, ...SKILLS.map((x) => ({ value: x as Skill | "all", label: t(`skills.${x}`) }))]}
        />
        <FilterReset
          active={venueId !== "all" || skill !== "all"}
          onReset={() => {
            setVenueId("all");
            setSkill("all");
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
        <ul className="coach-cards">
          {list.map((c) => {
            const classes = allPrograms.filter((p) => p.coachIds.includes(c.id));
            const upcoming = clinics.filter((x) => x.coachId === c.id);
            return (
              <li key={c.id} className="coach-card">
                <div className="coach-card-head">
                  <Avatar id={c.id} />
                  <div>
                    <p className="h3">
                      <PersonLink id={c.id} />
                    </p>
                    <span className="tag">{t(`coach.employment.${c.employment}`)}</span>
                  </div>
                </div>
                <div className="stack-sm">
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
                <div className="btn-row">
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
