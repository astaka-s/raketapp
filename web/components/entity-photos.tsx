"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { useI18n } from "@/i18n/client";
import { OWNED_VENUE_IDS, courtsOf, venueById } from "@/lib/data";
import { MAX_PHOTOS, savePhotos, usePhotoSets, usePhotos, type PhotoKind } from "@/lib/store";
import { Dialog } from "./dialog";
import { Icon } from "./icons";
import { readImageFile } from "./profile-photo";

/** Listing photos are shown at card width, so 1024 px keeps them sharp and small enough to store. */
const PHOTO_DIM = 1024;
const PHOTO_QUALITY = 0.8;

/** The cover photo on a card, or nothing when the owner has not added one. */
export function PhotoCover({
  kind,
  refId,
  alt,
  className = "",
}: {
  kind: PhotoKind;
  refId: string;
  alt: string;
  className?: string;
}) {
  const { t } = useI18n();
  const photos = usePhotos(kind, refId);
  if (photos.length === 0) return null;
  return (
    <div className={`photo-cover ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- local data URL, nothing to optimise */}
      <img src={photos[0]} alt={alt} />
      {photos.length > 1 ? <span className="photo-count">{t("photos.count", { n: photos.length })}</span> : null}
    </div>
  );
}

/** Every photo of one thing as a swipeable row. Renders nothing when there are none. */
export function PhotoGallery({ kind, refId, label }: { kind: PhotoKind; refId: string; label: string }) {
  const { t } = useI18n();
  const photos = usePhotos(kind, refId);
  if (photos.length === 0) return null;
  return (
    <ul className="photo-gallery" aria-label={label}>
      {photos.map((src, i) => (
        <li key={i}>
          {/* eslint-disable-next-line @next/next/no-img-element -- local data URL */}
          <img src={src} alt={t("photos.nth", { name: label, n: i + 1, total: photos.length })} />
        </li>
      ))}
    </ul>
  );
}

/** Button that opens the photo editor; shows how many photos there are. */
export function PhotoButton({ kind, refId, label }: { kind: PhotoKind; refId: string; label: string }) {
  const { t } = useI18n();
  const photos = usePhotos(kind, refId);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn btn-ghost btn-small" onClick={() => setOpen(true)}>
        <Icon name="image" />
        {photos.length ? t("photos.manage", { n: photos.length }) : t("photos.add")}
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t("photos.title", { name: label })}>
        {open ? <PhotoManager kind={kind} refId={refId} label={label} /> : null}
      </Dialog>
    </>
  );
}

/** Add from the gallery or the camera, pick the cover, remove. The first photo is the cover. */
export function PhotoManager({ kind, refId, label }: { kind: PhotoKind; refId: string; label: string }) {
  const { t } = useI18n();
  const photos = usePhotos(kind, refId);
  const pickRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const left = MAX_PHOTOS - photos.length;

  const store = (next: string[], okText: string) => {
    if (savePhotos(kind, refId, next)) setStatus({ tone: "ok", text: okText });
    else setStatus({ tone: "error", text: t("photos.storageFull") });
  };

  const onFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;
    const images = files.filter((f) => f.type.startsWith("image/"));
    if (images.length === 0) {
      setStatus({ tone: "error", text: t("photos.notImage") });
      return;
    }
    const take = images.slice(0, left);
    setBusy(true);
    try {
      const added = await Promise.all(take.map((f) => readImageFile(f, PHOTO_DIM, PHOTO_QUALITY)));
      const skipped = images.length - take.length;
      store(
        [...photos, ...added],
        skipped > 0 ? t("photos.addedSome", { n: added.length, max: MAX_PHOTOS }) : t("photos.added", { n: added.length }),
      );
    } catch {
      setStatus({ tone: "error", text: t("photos.readFailed") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <p className="small muted">{t("photos.hint", { max: MAX_PHOTOS })}</p>

      {photos.length > 0 ? (
        <ol className="photo-manage-grid">
          {photos.map((src, i) => (
            <li key={i} className="photo-manage-item">
              {/* eslint-disable-next-line @next/next/no-img-element -- local data URL */}
              <img src={src} alt={t("photos.nth", { name: label, n: i + 1, total: photos.length })} />
              {i === 0 ? <span className="photo-cover-tag">{t("photos.cover")}</span> : null}
              <div className="photo-manage-actions">
                {i > 0 ? (
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    aria-label={t("photos.makeCoverOf", { n: i + 1 })}
                    onClick={() => store([src, ...photos.filter((_, j) => j !== i)], t("photos.coverSet"))}
                  >
                    {t("photos.makeCover")}
                  </button>
                ) : null}
                <button
                  type="button"
                  className="btn btn-ghost btn-small"
                  aria-label={t("photos.removeOf", { n: i + 1 })}
                  onClick={() => store(photos.filter((_, j) => j !== i), t("photos.removed"))}
                >
                  {t("photos.remove")}
                </button>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="photo-empty">{t("photos.empty")}</p>
      )}

      {left > 0 ? (
        <div className="row">
          <button type="button" className="btn btn-secondary btn-small" disabled={busy} onClick={() => pickRef.current?.click()}>
            <Icon name="image" />
            {t("photos.pick")}
          </button>
          <button type="button" className="btn btn-ghost btn-small" disabled={busy} onClick={() => cameraRef.current?.click()}>
            <Icon name="camera" />
            {t("photos.camera")}
          </button>
          <input ref={pickRef} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} aria-hidden="true" onChange={onFiles} />
          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={onFiles}
          />
        </div>
      ) : (
        <p className="small muted">{t("photos.full", { max: MAX_PHOTOS })}</p>
      )}

      <div aria-live="polite">
        {busy ? <p className="small muted">{t("photos.processing")}</p> : null}
        {status ? (
          <p className={status.tone === "error" ? "error-text" : "small"} role={status.tone === "error" ? "alert" : undefined}>
            {status.text}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/** Venue owner: photos of each owned venue and of every court in it. */
export function VenuePhotoSettings() {
  const { t } = useI18n();
  const [venueId, setVenueId] = useState(OWNED_VENUE_IDS[0]);
  const venue = venueById(venueId)!;
  return (
    <section className="panel stack" aria-labelledby="venue-photos-heading">
      <div className="stack-sm">
        <h2 id="venue-photos-heading" className="h2">
          {t("photos.venueHeading")}
        </h2>
        <p className="small muted">{t("photos.venueIntro")}</p>
      </div>
      <div className="field" style={{ maxWidth: 360 }}>
        <label htmlFor="vp-venue">{t("calendar.venue")}</label>
        <select id="vp-venue" className="select" value={venueId} onChange={(e) => setVenueId(e.target.value)}>
          {OWNED_VENUE_IDS.map((id) => (
            <option key={id} value={id}>
              {venueById(id)?.name}
            </option>
          ))}
        </select>
      </div>
      <ul className="list">
        <PhotoRow kind="venue" refId={venue.id} label={venue.name} />
        {courtsOf(venue.id).map((c) => (
          <PhotoRow key={c.id} kind="court" refId={c.id} label={`${venue.name}, ${t("common.court")} ${c.name}`} />
        ))}
      </ul>
    </section>
  );
}

function PhotoRow({ kind, refId, label }: { kind: PhotoKind; refId: string; label: string }) {
  const { t } = useI18n();
  const photos = usePhotos(kind, refId);
  return (
    <li className="row-between photo-row">
      <div className="row" style={{ gap: "var(--s3)" }}>
        {photos[0] ? (
          // eslint-disable-next-line @next/next/no-img-element -- local data URL
          <img className="photo-thumb" src={photos[0]} alt="" />
        ) : (
          <span className="photo-thumb photo-thumb-empty" aria-hidden="true">
            <Icon name="image" />
          </span>
        )}
        <div>
          <p className="h3">{label}</p>
          <p className="small muted">{photos.length ? t("photos.count", { n: photos.length }) : t("photos.empty")}</p>
        </div>
      </div>
      <PhotoButton kind={kind} refId={refId} label={label} />
    </li>
  );
}

/** Player venue page: the venue's photos, then each court that has photos. */
export function VenuePhotos({ venueId }: { venueId: string }) {
  const { t } = useI18n();
  const venue = venueById(venueId)!;
  const sets = usePhotoSets();
  const courts = courtsOf(venueId).filter((c) => sets.some((s) => s.id === `court:${c.id}`));
  return (
    <div className="stack">
      <PhotoGallery kind="venue" refId={venueId} label={venue.name} />
      {courts.length ? (
        <section className="stack-sm" aria-labelledby="court-photos-heading">
          <h2 id="court-photos-heading" className="h3">
            {t("photos.courtsHeading")}
          </h2>
          {courts.map((c) => (
            <div key={c.id} className="stack-sm">
              <p className="small">
                {t("common.court")} {c.name} · {t(`courtTypes.${c.type}`)}
              </p>
              <PhotoGallery kind="court" refId={c.id} label={`${t("common.court")} ${c.name}`} />
            </div>
          ))}
        </section>
      ) : null}
    </div>
  );
}
