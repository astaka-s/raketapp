"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { useI18n } from "@/i18n/client";
import {
  ACADEMY_ID,
  ARRIVE_MINUTES,
  BALL_INFO,
  COACH_ME,
  ME,
  RACKET_INFO,
  RAIN_PLANS,
  coachById,
  playerById,
  venueById,
  type Host,
  type ListingInfo,
  type PracticalInfo,
} from "@/lib/data";
import { MAX_PHOTOS, savePhotos, type PhotoKind } from "@/lib/store";
import { PhotoCover } from "./entity-photos";
import { Segmented } from "./filters";
import { Icon } from "./icons";
import { readImageFile } from "./profile-photo";

export const TITLE_MAX = 80;
export const TEXT_MAX = 1000;
export const SHORT_MAX = 200;

export interface ListingDraft {
  title: string;
  description: string;
  terms: string;
  photos: string[];
  details: PracticalInfo;
}
export const emptyListing = (): ListingDraft => ({ title: "", description: "", terms: "", photos: [], details: {} });

export type ListingErrors = Partial<Record<"title" | "description" | "terms" | "details", string>>;

export function useListingValidation() {
  const { t } = useI18n();
  return (d: ListingDraft, titleRequired = true): ListingErrors => {
    const e: ListingErrors = {};
    const title = d.title.trim();
    if ((titleRequired || title) && (title.length < 3 || title.length > TITLE_MAX)) e.title = t("listing.errors.title", { max: TITLE_MAX });
    if (d.description.length > TEXT_MAX) e.description = t("listing.errors.long", { max: TEXT_MAX });
    if (d.terms.length > TEXT_MAX) e.terms = t("listing.errors.long", { max: TEXT_MAX });
    const short = [d.details.parking, d.details.bring, d.details.rainNote];
    if (short.some((x) => (x ?? "").length > SHORT_MAX)) e.details = t("listing.errors.long", { max: SHORT_MAX });
    return e;
  };
}

/** Trimmed text fields ready to store; empty ones are left out. */
export function listingInfo(d: ListingDraft, host: Host): ListingInfo {
  const out: ListingInfo = { host };
  if (d.title.trim()) out.title = d.title.trim();
  if (d.description.trim()) out.description = d.description.trim();
  if (d.terms.trim()) out.terms = d.terms.trim();
  const details = cleanDetails(d.details);
  if (details) out.details = details;
  return out;
}

/** Drops empty answers; returns undefined when the host said nothing. */
function cleanDetails(d: PracticalInfo): PracticalInfo | undefined {
  const out: PracticalInfo = {};
  if (d.rackets) out.rackets = d.rackets;
  if (d.balls) out.balls = d.balls;
  if (d.rain) out.rain = d.rain;
  if (d.rainNote?.trim()) out.rainNote = d.rainNote.trim();
  if (d.parking?.trim()) out.parking = d.parking.trim();
  if (d.arriveMinutes) out.arriveMinutes = d.arriveMinutes;
  if (d.bring?.trim()) out.bring = d.bring.trim();
  return Object.keys(out).length ? out : undefined;
}

/** Saves photos picked before the activity existed, under its new id. */
export function commitPhotos(kind: PhotoKind, id: string, d: ListingDraft) {
  if (d.photos.length) savePhotos(kind, id, d.photos);
}

export function hostFor(role: Host["role"]): Host {
  if (role === "coach") return { role, id: COACH_ME };
  if (role === "academy") return { role, id: ACADEMY_ID };
  if (role === "venue") return { role, id: "owner" };
  return { role, id: ME };
}

/** Display name of a host; a venue owner is shown by the venue of the activity. */
export function useHostName() {
  const { t } = useI18n();
  return (host: Host | undefined, venueId?: string) => {
    if (!host) return "";
    if (host.role === "coach") return coachById(host.id)?.name ?? "";
    if (host.role === "academy") return t("listing.academyName");
    if (host.role === "venue") return venueById(venueId ?? "")?.name ?? t("listing.venueHost");
    return host.id === ME ? t("book.you") : (playerById(host.id)?.name ?? "");
  };
}

/** Title, description, photos and terms, written by whoever hosts the activity. */
export function ListingFields({
  value,
  onChange,
  errors = {},
  idPrefix,
  showTitle = true,
  titleRequired = true,
  titlePlaceholder,
}: {
  value: ListingDraft;
  onChange: (v: ListingDraft) => void;
  errors?: ListingErrors;
  idPrefix: string;
  showTitle?: boolean;
  titleRequired?: boolean;
  titlePlaceholder?: string;
}) {
  const { t } = useI18n();
  const fileRef = useRef<HTMLInputElement>(null);
  const [photoError, setPhotoError] = useState("");
  const set = (patch: Partial<ListingDraft>) => onChange({ ...value, ...patch });
  const id = (k: string) => `${idPrefix}-${k}`;
  const err = (k: keyof ListingErrors) =>
    errors[k] ? (
      <p id={id(`${k}-err`)} className="error-text">
        {errors[k]}
      </p>
    ) : null;

  const onFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith("image/"));
    e.target.value = "";
    if (!files.length) return setPhotoError(t("photos.notImage"));
    try {
      const room = MAX_PHOTOS - value.photos.length;
      const added = await Promise.all(files.slice(0, room).map((f) => readImageFile(f, 1024, 0.8)));
      setPhotoError(files.length > room ? t("photos.addedSome", { n: added.length, max: MAX_PHOTOS }) : "");
      set({ photos: [...value.photos, ...added] });
    } catch {
      setPhotoError(t("photos.readFailed"));
    }
  };

  return (
    <fieldset className="stack listing-fields">
      <legend className="h3">{t("listing.legend")}</legend>
      {showTitle ? (
        <div className="field">
          <label htmlFor={id("title")}>{titleRequired ? t("listing.title") : t("listing.titleOptional")}</label>
          <input
            id={id("title")}
            className="input"
            value={value.title}
            maxLength={TITLE_MAX + 20}
            onChange={(e) => set({ title: e.target.value })}
            placeholder={titlePlaceholder}
            aria-required={titleRequired || undefined}
            aria-invalid={Boolean(errors.title) || undefined}
            aria-describedby={errors.title ? id("title-err") : undefined}
          />
          {err("title")}
        </div>
      ) : null}
      <div className="field">
        <label htmlFor={id("desc")}>{t("listing.description")}</label>
        <textarea
          id={id("desc")}
          className="input"
          rows={4}
          value={value.description}
          onChange={(e) => set({ description: e.target.value })}
          placeholder={t("listing.descriptionPlaceholder")}
          aria-invalid={Boolean(errors.description) || undefined}
          aria-describedby={errors.description ? id("description-err") : id("desc-count")}
        />
        <p id={id("desc-count")} className="hint num">
          {value.description.length}/{TEXT_MAX}
        </p>
        {err("description")}
      </div>

      <div className="stack-sm">
        <p className="label">{t("listing.photos")}</p>
        {value.photos.length ? (
          <ol className="photo-manage-grid">
            {value.photos.map((src, i) => (
              <li key={i} className="photo-manage-item">
                {/* eslint-disable-next-line @next/next/no-img-element -- local data URL */}
                <img src={src} alt={t("listing.photoN", { n: i + 1 })} />
                {i === 0 ? <span className="photo-cover-tag">{t("photos.cover")}</span> : null}
                <div className="photo-manage-actions">
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    aria-label={t("photos.removeOf", { n: i + 1 })}
                    onClick={() => set({ photos: value.photos.filter((_, j) => j !== i) })}
                  >
                    {t("photos.remove")}
                  </button>
                </div>
              </li>
            ))}
          </ol>
        ) : null}
        {value.photos.length < MAX_PHOTOS ? (
          <div>
            <button type="button" className="btn btn-ghost btn-small" onClick={() => fileRef.current?.click()}>
              <Icon name="image" />
              {t("photos.add")}
            </button>
            <input ref={fileRef} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} aria-hidden="true" onChange={onFiles} />
          </div>
        ) : null}
        <p className="hint">{t("listing.photosHint", { max: MAX_PHOTOS })}</p>
        {photoError ? (
          <p className="error-text" role="alert">
            {photoError}
          </p>
        ) : null}
      </div>

      <PracticalFields value={value.details} onChange={(details) => set({ details })} idPrefix={idPrefix} error={errors.details} />

      <div className="field">
        <label htmlFor={id("terms")}>{t("listing.terms")}</label>
        <textarea
          id={id("terms")}
          className="input"
          rows={3}
          value={value.terms}
          onChange={(e) => set({ terms: e.target.value })}
          placeholder={t("listing.termsPlaceholder")}
          aria-invalid={Boolean(errors.terms) || undefined}
          aria-describedby={errors.terms ? id("terms-err") : id("terms-hint")}
        />
        <p id={id("terms-hint")} className="hint">
          {t("listing.termsHint")}
        </p>
        {err("terms")}
      </div>
    </fieldset>
  );
}

/** Description and host on a card; terms behind a disclosure. */
export function ListingSummary({ info, venueId, clamp = true }: { info: ListingInfo; venueId?: string; clamp?: boolean }) {
  const { t } = useI18n();
  const hostName = useHostName();
  return (
    <>
      {info.host ? <p className="small muted">{t("listing.hostedBy", { name: hostName(info.host, venueId) })}</p> : null}
      {info.description ? <p className={`listing-desc ${clamp ? "clamp-3" : ""}`}>{info.description}</p> : null}
      {info.details ? <PracticalFacts details={info.details} /> : null}
      {info.details || info.terms ? (
        <details className="listing-terms">
          <summary>{t(info.details ? "listing.moreInfo" : "listing.termsShow")}</summary>
          <div className="stack-sm">
            {info.details ? <PracticalList details={info.details} /> : null}
            {info.terms ? (
              <>
                <p className="label">{t("listing.terms")}</p>
                <p className="small listing-terms-text">{info.terms}</p>
              </>
            ) : null}
          </div>
        </details>
      ) : null}
    </>
  );
}

/** Players agree to the host's terms before paying; renders nothing when there are none. */
export function TermsConsent({ terms, checked, onChange, id }: { terms?: string; checked: boolean; onChange: (v: boolean) => void; id: string }) {
  const { t } = useI18n();
  if (!terms) return null;
  return (
    <div className="stack-sm listing-consent">
      <p className="label">{t("listing.termsFromHost")}</p>
      <p className="small listing-terms-text">{terms}</p>
      <label className="check-row" htmlFor={id}>
        <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        {t("listing.agree")}
      </label>
    </div>
  );
}

/** Rackets, balls, rain, parking, arrival and what to bring. Every answer is optional. */
function PracticalFields({
  value,
  onChange,
  idPrefix,
  error,
}: {
  value: PracticalInfo;
  onChange: (v: PracticalInfo) => void;
  idPrefix: string;
  error?: string;
}) {
  const { t } = useI18n();
  const set = (patch: Partial<PracticalInfo>) => onChange({ ...value, ...patch });
  const id = (k: string) => `${idPrefix}-d-${k}`;
  return (
    <fieldset className="stack practical-fields">
      <legend className="label">{t("listing.practical")}</legend>
      <p className="hint">{t("listing.practicalHint")}</p>
      <div className="field">
        <span className="label-text" aria-hidden="true">{t("listing.rackets")}</span>
        <Segmented
          full
          label={t("listing.rackets")}
          value={value.rackets ?? ("" as never)}
          onChange={(v) => set({ rackets: v === value.rackets ? undefined : v })}
          options={RACKET_INFO.map((r) => ({ value: r, label: t(`listing.racket.${r}`) }))}
        />
      </div>
      <div className="field">
        <span className="label-text" aria-hidden="true">{t("listing.balls")}</span>
        <Segmented
          full
          label={t("listing.balls")}
          value={value.balls ?? ("" as never)}
          onChange={(v) => set({ balls: v === value.balls ? undefined : v })}
          options={BALL_INFO.map((b) => ({ value: b, label: t(`listing.ball.${b}`) }))}
        />
      </div>
      <div className="field">
        <label htmlFor={id("rain")}>{t("listing.rain")}</label>
        <select
          id={id("rain")}
          className="select"
          value={value.rain ?? ""}
          onChange={(e) => set({ rain: (e.target.value || undefined) as PracticalInfo["rain"] })}
        >
          <option value="">{t("listing.notSaid")}</option>
          {RAIN_PLANS.map((r) => (
            <option key={r} value={r}>
              {t(`listing.rainPlan.${r}`)}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor={id("rainNote")}>{t("listing.rainNote")}</label>
        <input
          id={id("rainNote")}
          className="input"
          value={value.rainNote ?? ""}
          maxLength={SHORT_MAX}
          onChange={(e) => set({ rainNote: e.target.value })}
          placeholder={t("listing.rainNotePlaceholder")}
        />
      </div>
      <div className="field">
        <label htmlFor={id("parking")}>{t("listing.parking")}</label>
        <input
          id={id("parking")}
          className="input"
          value={value.parking ?? ""}
          maxLength={SHORT_MAX}
          onChange={(e) => set({ parking: e.target.value })}
          placeholder={t("listing.parkingPlaceholder")}
        />
      </div>
      <div className="form-grid">
        <div className="field">
          <label htmlFor={id("arrive")}>{t("listing.arrive")}</label>
          <select
            id={id("arrive")}
            className="select"
            value={value.arriveMinutes ?? 0}
            onChange={(e) => set({ arriveMinutes: Number(e.target.value) || undefined })}
          >
            <option value={0}>{t("listing.notSaid")}</option>
            {ARRIVE_MINUTES.map((m) => (
              <option key={m} value={m}>
                {t("listing.arriveBefore", { n: m })}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor={id("bring")}>{t("listing.bring")}</label>
          <input
            id={id("bring")}
            className="input"
            value={value.bring ?? ""}
            maxLength={SHORT_MAX}
            onChange={(e) => set({ bring: e.target.value })}
            placeholder={t("listing.bringPlaceholder")}
          />
        </div>
      </div>
      {error ? (
        <p className="error-text" role="alert">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

/** The three answers players scan for on a card: rackets, balls and rain. */
export function PracticalFacts({ details: d }: { details: PracticalInfo }) {
  const { t } = useI18n();
  const facts = [
    d.rackets ? t(`listing.racketFact.${d.rackets}`) : null,
    d.balls ? t(`listing.ballFact.${d.balls}`) : null,
    d.rain ? t(`listing.rainFact.${d.rain}`) : null,
  ].filter((x): x is string => Boolean(x));
  if (!facts.length) return null;
  return (
    <ul className="facts" aria-label={t("listing.practical")}>
      {facts.map((f) => (
        <li key={f} className="tag">
          {f}
        </li>
      ))}
    </ul>
  );
}

/** Every practical answer the host gave, as label and value rows. */
export function PracticalList({ details: d }: { details: PracticalInfo }) {
  const { t } = useI18n();
  const rows: Array<[string, string]> = [];
  if (d.rackets) rows.push([t("listing.rackets"), t(`listing.racket.${d.rackets}`)]);
  if (d.balls) rows.push([t("listing.balls"), t(`listing.ball.${d.balls}`)]);
  if (d.rain || d.rainNote)
    rows.push([t("listing.rainShort"), [d.rain ? t(`listing.rainPlan.${d.rain}`) : "", d.rainNote ?? ""].filter(Boolean).join(". ")]);
  if (d.parking) rows.push([t("listing.parking"), d.parking]);
  if (d.arriveMinutes) rows.push([t("listing.arrive"), t("listing.arriveBefore", { n: d.arriveMinutes })]);
  if (d.bring) rows.push([t("listing.bring"), d.bring]);
  if (!rows.length) return null;
  return (
    <dl className="practical-list">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Banner, description and every practical answer, for join and pay dialogs. */
export function ListingDetails({ info, kind, refId, alt }: { info: ListingInfo; kind: PhotoKind; refId: string; alt: string }) {
  if (!info.description && !info.details) return <PhotoCover kind={kind} refId={refId} alt={alt} />;
  return (
    <div className="stack-sm listing-details">
      <PhotoCover kind={kind} refId={refId} alt={alt} />
      {info.description ? <p className="listing-desc small">{info.description}</p> : null}
      {info.details ? <PracticalList details={info.details} /> : null}
    </div>
  );
}
