"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useI18n } from "@/i18n/client";
import { PROTOTYPE_NOW, venueById, type Host } from "@/lib/data";
import { formatDay, formatIdr, formatTime } from "@/lib/format";
import { useAddedPrograms, useCreatedClinics, useHostedMabar } from "@/lib/store";
import { PhotoButton, PhotoCover } from "./entity-photos";
import { HostMabarForm, HostedList } from "./host-mabar";
import { ListingSummary } from "./listing-fields";
import { EmptyState } from "./states";

type HostRole = Exclude<Host["role"], "player">;

/** Where a role creates each kind of activity. */
export function createLinks(role: HostRole): Array<{ key: "mabar" | "clinic" | "class"; href: string }> {
  return [
    { key: "mabar", href: `/${role}/host/mabar` },
    { key: "clinic", href: role === "coach" ? "/coach/clinics/new" : `/${role}/host/clinic` },
    { key: "class", href: role === "coach" ? "/coach/classes/new" : role === "academy" ? "/academy/programs/new" : "/venue/host/class" },
  ];
}

/** Everything this role hosts: mabar, clinics and classes, with photos and details. */
export function HostHub({ role }: { role: HostRole }) {
  const { t, locale } = useI18n();
  const mabar = useHostedMabar().filter((m) => m.host?.role === role && m.end > PROTOTYPE_NOW);
  const clinics = useCreatedClinics().filter((c) => (c.host?.role ?? "coach") === role);
  const classes = useAddedPrograms().filter((p) => p.host?.role === role);

  return (
    <div className="stack-xl">
      <div className="row">
        {createLinks(role).map((l) => (
          <Link key={l.key} href={`/${locale}${l.href}`} className="btn btn-secondary btn-small">
            {t(`host.create.${l.key}`)}
          </Link>
        ))}
      </div>

      <section className="panel stack" aria-labelledby="hh-mabar">
        <h2 id="hh-mabar" className="h2">
          {t("host.mabar")}
        </h2>
        {mabar.length ? <HostedList items={mabar} /> : <EmptyState title={t("host.emptyTitle")} body={t("host.emptyMabar")} />}
      </section>

      <section className="panel stack" aria-labelledby="hh-clinic">
        <h2 id="hh-clinic" className="h2">
          {t("host.clinics")}
        </h2>
        {clinics.length ? (
          <ul className="list">
            {clinics.map((c) => {
              const v = venueById(c.venueId)!;
              const title = c.title ?? t(`skills.${c.focus}`);
              return (
                <li key={c.id} className="stack-sm">
                  <PhotoCover kind="clinic" refId={c.id} alt={title} />
                  <div className="row-between">
                    <div>
                      <p className="h3">{title}</p>
                      <p className="small muted">
                        {formatDay(c.start, v.timezone, locale)}, {formatTime(c.start, v.timezone, locale)} · {v.name} ·{" "}
                        {t("clinic.seats", { joined: c.joined.length, seats: c.seats })}
                      </p>
                    </div>
                    <p className="num">{formatIdr(c.feePerPlayer, locale)}</p>
                  </div>
                  <ListingSummary info={c} venueId={c.venueId} />
                  <div>
                    <PhotoButton kind="clinic" refId={c.id} label={title} />
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState title={t("host.emptyTitle")} body={t("host.emptyClinic")} />
        )}
      </section>

      <section className="panel stack" aria-labelledby="hh-class">
        <h2 id="hh-class" className="h2">
          {t("host.classes")}
        </h2>
        {classes.length ? (
          <ul className="list">
            {classes.map((p) => {
              const v = venueById(p.venueId)!;
              return (
                <li key={p.id} className="stack-sm">
                  <PhotoCover kind="program" refId={p.id} alt={p.name} />
                  <div className="row-between">
                    <div>
                      <p className="h3">{p.name}</p>
                      <p className="small muted">
                        {v.name} · {t("coachClasses.enrolled", { n: p.enrolled, cap: p.capacity })}
                      </p>
                    </div>
                    <p className="num">{formatIdr(p.fee, locale)}</p>
                  </div>
                  <ListingSummary info={p} venueId={p.venueId} />
                  <div>
                    <PhotoButton kind="program" refId={p.id} label={p.name} />
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState title={t("host.emptyTitle")} body={t("host.emptyClass")} />
        )}
      </section>
    </div>
  );
}

/** Full-page mabar form for coaches, the academy and venue owners. */
export function HostMabarPage({ role }: { role: HostRole }) {
  const { locale } = useI18n();
  const router = useRouter();
  return (
    <div className="panel">
      <HostMabarForm role={role} onDone={(_msg, id) => router.push(`/${locale}/${role}/host?created=${id}`)} />
    </div>
  );
}
