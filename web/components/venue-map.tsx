"use client";

import Link from "next/link";
import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { OWNED_VENUE_IDS, PROTOTYPE_NOW, cities, courtsOf, venueById } from "@/lib/data";
import { formatIdr } from "@/lib/format";
import { directionsUrl, inIndonesia, mapEmbedUrl, mapOpenUrl, parseLocation, type LatLng } from "@/lib/maps";
import {
  addVenueApplication,
  removeVenueApplication,
  saveVenueLocation,
  useVenueApplications,
  useVenueLocation,
} from "@/lib/store";
import { Dialog } from "./dialog";

/** The Google map for one place, with links that open Google Maps. */
export function MapFrame({ at, name, address }: { at: LatLng; name: string; address?: string }) {
  const { t } = useI18n();
  return (
    <div className="stack-sm">
      <div className="map-frame">
        <iframe
          title={t("maps.frameTitle", { name })}
          src={mapEmbedUrl(at)}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
        />
      </div>
      {address ? <p className="small">{address}</p> : null}
      <div className="row">
        <a className="btn btn-secondary btn-small" href={directionsUrl(at)} target="_blank" rel="noopener noreferrer">
          {t("maps.directions")}
          <span className="sr-only"> {t("maps.newTab")}</span>
        </a>
        <a className="btn btn-ghost btn-small" href={mapOpenUrl(at)} target="_blank" rel="noopener noreferrer">
          {t("maps.open")}
          <span className="sr-only"> {t("maps.newTab")}</span>
        </a>
      </div>
    </div>
  );
}

/** Player venue page: where the venue is. */
export function VenueLocationSection({ venueId }: { venueId: string }) {
  const { t } = useI18n();
  const loc = useVenueLocation(venueId);
  const venue = venueById(venueId);
  if (!loc || !venue) return null;
  return (
    <section className="panel stack" aria-labelledby="venue-location-heading" style={{ marginBottom: "var(--s6)" }}>
      <h2 id="venue-location-heading" className="h2">
        {t("maps.location")}
      </h2>
      <MapFrame at={loc} name={venue.name} address={loc.address} />
    </section>
  );
}

/** Paste a Google Maps link or coordinates, or use this device's location; shows the pin as it is read. */
export function LocationPicker({
  value,
  onChange,
  invalid,
  describedBy,
}: {
  value: LatLng | null;
  onChange: (v: LatLng | null) => void;
  invalid?: boolean;
  describedBy?: string;
}) {
  const { t } = useI18n();
  const [text, setText] = useState(value ? `${value.lat}, ${value.lng}` : "");
  const [status, setStatus] = useState("");
  const read = (s: string) => {
    setText(s);
    const parsed = parseLocation(s);
    onChange(parsed);
    if (!s.trim()) setStatus("");
    else if (!parsed) setStatus(s.includes("goo.gl") ? t("maps.shortLink") : t("maps.unreadable"));
    else setStatus(inIndonesia(parsed) ? "" : t("maps.outsideIndonesia"));
  };
  return (
    <div className="stack-sm">
      <div className="field">
        <label htmlFor="loc-input">{t("maps.pickLabel")}</label>
        <input
          id="loc-input"
          className="input"
          value={text}
          onChange={(e) => read(e.target.value)}
          placeholder="-6.2607, 106.8137"
          aria-invalid={invalid || undefined}
          aria-describedby={["loc-hint", describedBy].filter(Boolean).join(" ")}
        />
        <p id="loc-hint" className="hint">
          {t("maps.pickHint")}
        </p>
      </div>
      <div>
        <button
          type="button"
          className="btn btn-ghost btn-small"
          onClick={() => {
            if (!("geolocation" in navigator)) {
              setStatus(t("maps.noGeo"));
              return;
            }
            setStatus(t("maps.locating"));
            navigator.geolocation.getCurrentPosition(
              (pos) => read(`${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`),
              () => setStatus(t("maps.geoDenied")),
              { enableHighAccuracy: true, timeout: 10_000 },
            );
          }}
        >
          {t("maps.useMine")}
        </button>
      </div>
      <p className="small" role="status">
        {status}
      </p>
      {value ? <MapFrame at={value} name={t("maps.preview")} /> : null}
    </div>
  );
}

/* ---------- Venue owner: my venues and registering a new one ---------- */

export function MyVenues() {
  const { t, locale } = useI18n();
  const applications = useVenueApplications();
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <div className="stack-xl">
      <div>
        <Link href={`/${locale}/venue/venues/new`} className="btn btn-primary">
          {t("maps.register")}
        </Link>
      </div>
      {OWNED_VENUE_IDS.map((id) => (
        <OwnedVenue key={id} venueId={id} onEdit={() => setEditing(id)} />
      ))}
      {applications.length ? (
        <section className="stack" aria-labelledby="apps-heading">
          <h2 id="apps-heading" className="h2">
            {t("maps.applications")}
          </h2>
          {applications.map((a) => (
            <article key={a.id} className="panel stack" aria-labelledby={`${a.id}-h`}>
              <div className="row-between">
                <h3 id={`${a.id}-h`} className="h3">
                  {a.name}
                </h3>
                <span className="tag">{t("maps.pending")}</span>
              </div>
              <p className="small muted">
                {t("maps.appSummary", {
                  courts: a.courts,
                  type: t(`courtTypes.${a.courtType}`),
                  open: String(a.openHour).padStart(2, "0"),
                  close: String(a.closeHour).padStart(2, "0"),
                  offPeak: formatIdr(a.offPeakPerHour, locale),
                  peak: formatIdr(a.peakPerHour, locale),
                })}
              </p>
              <MapFrame at={a} name={a.name} address={a.address} />
              <div>
                <button type="button" className="btn btn-ghost btn-small" onClick={() => removeVenueApplication(a.id)}>
                  {t("maps.withdraw")}
                </button>
              </div>
            </article>
          ))}
        </section>
      ) : null}
      <Dialog open={editing !== null} onClose={() => setEditing(null)} title={t("maps.editTitle", { name: venueById(editing ?? "")?.name ?? "" })}>
        {editing ? <EditLocation venueId={editing} onDone={() => setEditing(null)} /> : null}
      </Dialog>
    </div>
  );
}

function OwnedVenue({ venueId, onEdit }: { venueId: string; onEdit: () => void }) {
  const { t } = useI18n();
  const venue = venueById(venueId)!;
  const loc = useVenueLocation(venueId)!;
  return (
    <section className="panel stack" aria-labelledby={`v-${venueId}-h`}>
      <div className="row-between">
        <div>
          <h2 id={`v-${venueId}-h`} className="h2">
            {venue.name}
          </h2>
          <p className="small muted">{t("maps.courtCount", { n: courtsOf(venueId).length })}</p>
        </div>
        <button type="button" className="btn btn-ghost btn-small" onClick={onEdit}>
          {t("maps.edit")}
        </button>
      </div>
      <MapFrame at={loc} name={venue.name} address={loc.address} />
    </section>
  );
}

function EditLocation({ venueId, onDone }: { venueId: string; onDone: () => void }) {
  const { t } = useI18n();
  const loc = useVenueLocation(venueId)!;
  const [address, setAddress] = useState(loc.address);
  const [at, setAt] = useState<LatLng | null>({ lat: loc.lat, lng: loc.lng });
  const [error, setError] = useState("");
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (address.trim().length < 5) return setError(t("maps.errors.address"));
        if (!at) return setError(t("maps.errors.location"));
        saveVenueLocation({ id: venueId, address: address.trim(), lat: at.lat, lng: at.lng });
        onDone();
      }}
      noValidate
    >
      <div className="field">
        <label htmlFor="loc-address">{t("maps.address")}</label>
        <textarea id="loc-address" className="input" rows={2} value={address} onChange={(e) => setAddress(e.target.value)} />
      </div>
      <LocationPicker value={at} onChange={setAt} invalid={Boolean(error) && !at} />
      {error ? (
        <p className="error-text" role="alert">
          {error}
        </p>
      ) : null}
      <button type="submit" className="btn btn-primary">
        {t("maps.save")}
      </button>
    </form>
  );
}

export function RegisterVenueForm() {
  const { t, locale } = useI18n();
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [cityId, setCityId] = useState<string>(cities[0].id);
  const [at, setAt] = useState<LatLng | null>(null);
  const [courts, setCourts] = useState("3");
  const [courtType, setCourtType] = useState<"indoor" | "outdoor" | "panoramic">("indoor");
  const [openHour, setOpenHour] = useState(7);
  const [closeHour, setCloseHour] = useState(23);
  const [offPeak, setOffPeak] = useState("300000");
  const [peak, setPeak] = useState("450000");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);

  if (done) {
    return (
      <div className="notice stack-sm" role="status">
        <p className="h3">{t("maps.submittedTitle")}</p>
        <p>{t("maps.submittedBody")}</p>
        <p>
          <Link href={`/${locale}/venue/venues`}>{t("maps.backToVenues")}</Link>
        </p>
      </div>
    );
  }

  const err = (k: string) =>
    errors[k] ? (
      <p id={`rv-${k}-err`} className="error-text">
        {errors[k]}
      </p>
    ) : null;

  return (
    <form
      className="panel stack-lg"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const next: Record<string, string> = {};
        if (name.trim().length < 3) next.name = t("maps.errors.name");
        if (address.trim().length < 5) next.address = t("maps.errors.address");
        if (!at) next.location = t("maps.errors.location");
        const c = Number(courts);
        if (!Number.isInteger(c) || c < 1 || c > 30) next.courts = t("maps.errors.courts");
        if (closeHour <= openHour) next.hours = t("maps.errors.hours");
        const op = Number(offPeak.replace(/\D/g, ""));
        const pk = Number(peak.replace(/\D/g, ""));
        if (!op || !pk) next.price = t("maps.errors.price");
        else if (pk < op) next.price = t("maps.errors.peakLower");
        setErrors(next);
        if (Object.keys(next).length || !at) return;
        addVenueApplication({
          id: `va-${Date.now().toString(36)}`,
          name: name.trim(),
          address: address.trim(),
          cityId,
          lat: at.lat,
          lng: at.lng,
          courts: c,
          courtType,
          openHour,
          closeHour,
          offPeakPerHour: op,
          peakPerHour: pk,
          submittedAt: PROTOTYPE_NOW,
        });
        setDone(true);
      }}
    >
      <div className="field">
        <label htmlFor="rv-name">{t("maps.name")}</label>
        <input id="rv-name" className="input" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={Boolean(errors.name) || undefined} aria-describedby={errors.name ? "rv-name-err" : undefined} />
        {err("name")}
      </div>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="rv-city">{t("account.city")}</label>
          <select id="rv-city" className="select" value={cityId} onChange={(e) => setCityId(e.target.value)}>
            {cities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="field">
        <label htmlFor="rv-address">{t("maps.address")}</label>
        <textarea id="rv-address" className="input" rows={2} value={address} onChange={(e) => setAddress(e.target.value)} aria-invalid={Boolean(errors.address) || undefined} aria-describedby={errors.address ? "rv-address-err" : undefined} />
        {err("address")}
      </div>
      <fieldset className="stack-sm">
        <legend>{t("maps.pinLegend")}</legend>
        <LocationPicker value={at} onChange={setAt} invalid={Boolean(errors.location)} describedBy={errors.location ? "rv-location-err" : undefined} />
        {err("location")}
      </fieldset>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="rv-courts">{t("maps.courts")}</label>
          <input id="rv-courts" className="input num" inputMode="numeric" value={courts} onChange={(e) => setCourts(e.target.value)} aria-invalid={Boolean(errors.courts) || undefined} aria-describedby={errors.courts ? "rv-courts-err" : undefined} />
          {err("courts")}
        </div>
        <div className="field">
          <label htmlFor="rv-type">{t("maps.courtType")}</label>
          <select id="rv-type" className="select" value={courtType} onChange={(e) => setCourtType(e.target.value as typeof courtType)}>
            {(["indoor", "outdoor", "panoramic"] as const).map((k) => (
              <option key={k} value={k}>
                {t(`courtTypes.${k}`)}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="rv-open">{t("maps.opens")}</label>
          <select id="rv-open" className="select" value={openHour} onChange={(e) => setOpenHour(Number(e.target.value))}>
            {Array.from({ length: 24 }, (_, h) => h).map((h) => (
              <option key={h} value={h}>
                {String(h).padStart(2, "0")}.00
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="rv-close">{t("maps.closes")}</label>
          <select id="rv-close" className="select" value={closeHour} onChange={(e) => setCloseHour(Number(e.target.value))} aria-invalid={Boolean(errors.hours) || undefined} aria-describedby={errors.hours ? "rv-hours-err" : undefined}>
            {Array.from({ length: 24 }, (_, h) => h + 1).map((h) => (
              <option key={h} value={h}>
                {String(h).padStart(2, "0")}.00
              </option>
            ))}
          </select>
          {err("hours")}
        </div>
        <div className="field">
          <label htmlFor="rv-offpeak">{t("maps.offPeak")}</label>
          <input id="rv-offpeak" className="input num" inputMode="numeric" value={offPeak} onChange={(e) => setOffPeak(e.target.value)} aria-invalid={Boolean(errors.price) || undefined} />
        </div>
        <div className="field">
          <label htmlFor="rv-peak">{t("maps.peak")}</label>
          <input id="rv-peak" className="input num" inputMode="numeric" value={peak} onChange={(e) => setPeak(e.target.value)} aria-invalid={Boolean(errors.price) || undefined} aria-describedby={errors.price ? "rv-price-err" : undefined} />
        </div>
      </div>
      {err("price")}
      <p className="hint">{t("maps.reviewHint")}</p>
      <div>
        <button type="submit" className="btn btn-primary">
          {t("maps.submit")}
        </button>
      </div>
    </form>
  );
}
