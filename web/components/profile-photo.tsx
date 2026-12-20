"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useI18n } from "@/i18n/client";
import { initials } from "@/lib/format";
import {
  DEFAULT_CROP,
  PHOTO_MAX_ZOOM,
  PHOTO_MIN_ZOOM,
  clearProfilePhoto,
  normaliseCrop,
  photoCropStyle,
  saveProfilePhoto,
  useProfilePhoto,
  type PhotoCrop,
} from "@/lib/store";
import { Dialog } from "./dialog";
import { Icon } from "./icons";

const MAX_DIM = 1280;
const JPEG_QUALITY = 0.85;
const PHONE_QUERY = "(max-width: 719px)";

function canvasToJpeg(
  source: CanvasImageSource,
  width: number,
  height: number,
  maxDim = MAX_DIM,
  quality = JPEG_QUALITY,
): string {
  const scale = Math.min(1, maxDim / Math.max(width, height));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas_unavailable");
  ctx.drawImage(source, 0, 0, w, h);
  return canvas.toDataURL("image/jpeg", quality);
}

/** Decodes an image file and re-encodes it as a JPEG no larger than `maxDim` on its long side. */
export function readImageFile(file: File, maxDim = MAX_DIM, quality = JPEG_QUALITY): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read_failed"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("decode_failed"));
      img.onload = () => {
        try {
          resolve(canvasToJpeg(img, img.naturalWidth, img.naturalHeight, maxDim, quality));
        } catch {
          reject(new Error("encode_failed"));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/**
 * A photo inside a frame with its crop applied. A blurred copy fills the frame first,
 * so moving or zooming out never leaves an empty edge.
 */
function CroppedPhoto({ src, crop, alt, className }: { src: string; crop: PhotoCrop; alt: string; className?: string }) {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- local data URL; decorative fill */}
      <img src={src} alt="" aria-hidden="true" className="photo-fill" />
      {/* eslint-disable-next-line @next/next/no-img-element -- local data URL cannot use next/image */}
      <img src={src} alt={alt} className={`photo-cropped ${className ?? ""}`} style={photoCropStyle(crop)} />
    </>
  );
}

type AvatarSize = "sm" | "md" | "lg";

/** The current player's round photo, with its own crop; initials when there is no photo. */
export function PlayerAvatar({
  name,
  size = "sm",
  onCourt = false,
}: {
  name: string;
  size?: AvatarSize;
  onCourt?: boolean;
}) {
  const { t } = useI18n();
  const photo = useProfilePhoto();

  if (photo) {
    return (
      <span className={`avatar avatar-photo avatar-${size}`} data-on-court={onCourt || undefined}>
        <CroppedPhoto src={photo.dataUrl} crop={photo.avatar} alt={t("profilePhoto.alt", { name })} />
      </span>
    );
  }

  return (
    <span className={`avatar avatar-${size}`} data-on-court={onCourt || undefined} aria-hidden="true">
      {initials(name)}
    </span>
  );
}

/**
 * Drag to move, pinch or the slider to zoom. Movement is a share of the frame, so the
 * same crop gives the same picture on the real page as long as the shape matches.
 */
function CropFrame({
  src,
  crop,
  onChange,
  aspect,
  round,
  guide,
  label,
}: {
  src: string;
  crop: PhotoCrop;
  onChange: (c: PhotoCrop) => void;
  aspect: string;
  round?: boolean;
  guide?: string;
  label: string;
}) {
  const { t } = useI18n();
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const start = useRef<{ crop: PhotoCrop; w: number; h: number; x: number; y: number; dist: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const id = useId();

  const snapshot = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const pts = [...pointers.current.values()];
    const cx = pts.reduce((a, p) => a + p.x, 0) / pts.length;
    const cy = pts.reduce((a, p) => a + p.y, 0) / pts.length;
    const dist = pts.length > 1 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0;
    start.current = { crop, w: r.width, h: r.height, x: cx, y: cy, dist };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    snapshot(e.currentTarget);
    setDragging(true);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId) || !start.current) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const s = start.current;
    const pts = [...pointers.current.values()];
    const cx = pts.reduce((a, p) => a + p.x, 0) / pts.length;
    const cy = pts.reduce((a, p) => a + p.y, 0) / pts.length;
    let zoom = s.crop.zoom;
    if (pts.length > 1 && s.dist > 0) {
      zoom = s.crop.zoom * (Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) / s.dist);
    }
    onChange(
      normaliseCrop({
        x: s.crop.x + ((cx - s.x) / s.w) * 100,
        y: s.crop.y + ((cy - s.y) / s.h) * 100,
        zoom,
      }),
    );
  };
  const onPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size > 0) snapshot(e.currentTarget);
    else {
      start.current = null;
      setDragging(false);
    }
  };
  const onWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    onChange(normaliseCrop({ ...crop, zoom: crop.zoom * (e.deltaY < 0 ? 1.06 : 1 / 1.06) }));
  };

  const round1 = (n: number) => Math.round(n);
  return (
    <div className="stack-sm">
      <div
        className="crop-frame"
        data-round={round || undefined}
        data-dragging={dragging || undefined}
        style={{ aspectRatio: aspect }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onWheel={onWheel}
      >
        <CroppedPhoto src={src} crop={crop} alt={label} />
        {guide ? (
          <div className="crop-guide" aria-hidden="true">
            <span>{guide}</span>
          </div>
        ) : null}
      </div>
      <p className="hint">{t("profilePhoto.cropHint")}</p>
      <div className="crop-sliders">
        <div className="crop-slider-row">
          <label htmlFor={`${id}-zoom`}>
            <span>{t("profilePhoto.cropZoom")}</span>
            <span className="num muted">{crop.zoom.toFixed(1)}×</span>
          </label>
          <input
            id={`${id}-zoom`}
            data-crop="zoom"
            type="range"
            min={PHOTO_MIN_ZOOM}
            max={PHOTO_MAX_ZOOM}
            step={0.05}
            value={crop.zoom}
            onChange={(e) => onChange(normaliseCrop({ ...crop, zoom: Number(e.target.value) }))}
          />
        </div>
        <div className="crop-slider-row">
          <label htmlFor={`${id}-x`}>
            <span>{t("profilePhoto.cropX")}</span>
            <span className="num muted">{round1(crop.x)}</span>
          </label>
          <input
            id={`${id}-x`}
            data-crop="x"
            type="range"
            min={-100}
            max={100}
            value={crop.x}
            onChange={(e) => onChange(normaliseCrop({ ...crop, x: Number(e.target.value) }))}
          />
        </div>
        <div className="crop-slider-row">
          <label htmlFor={`${id}-y`}>
            <span>{t("profilePhoto.cropY")}</span>
            <span className="num muted">{round1(crop.y)}</span>
          </label>
          <input
            id={`${id}-y`}
            data-crop="y"
            type="range"
            min={-100}
            max={100}
            value={crop.y}
            onChange={(e) => onChange(normaliseCrop({ ...crop, y: Number(e.target.value) }))}
          />
        </div>
      </div>
      <div>
        <button type="button" className="btn btn-ghost btn-small" onClick={() => onChange(DEFAULT_CROP)}>
          {t("profilePhoto.resetCrop")}
        </button>
      </div>
    </div>
  );
}

type DialogMode = "edit" | "camera-opening" | "camera-live" | "camera-captured" | "camera-fallback";
type Target = "hero" | "avatar";

function usePhotoEditor(name: string) {
  const { t } = useI18n();
  const photo = useProfilePhoto();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const captureInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<DialogMode>("edit");
  const [draftUrl, setDraftUrl] = useState<string | null>(null);
  const [hero, setHero] = useState<PhotoCrop>(DEFAULT_CROP);
  const [avatar, setAvatar] = useState<PhotoCrop>(DEFAULT_CROP);
  const [target, setTarget] = useState<Target>("hero");
  // The big photo fills the phone screen, or a 4:5 card on wider screens.
  const [heroAspect, setHeroAspect] = useState("4 / 5");
  const [isPhone, setIsPhone] = useState(false);
  const [captured, setCaptured] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [dialogError, setDialogError] = useState("");

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    return () => stopStream();
  }, [stopStream]);

  useEffect(() => {
    if (open && mode === "camera-live" && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [open, mode]);

  const startDraft = (url: string) => {
    setDraftUrl(url);
    setHero(DEFAULT_CROP);
    setAvatar(DEFAULT_CROP);
    setTarget("hero");
    setMode("edit");
  };

  const openEditor = () => {
    stopStream();
    const phone = window.matchMedia(PHONE_QUERY).matches;
    setIsPhone(phone);
    setHeroAspect(phone ? `${window.innerWidth} / ${window.innerHeight}` : "4 / 5");
    setDraftUrl(photo?.dataUrl ?? null);
    setHero(photo?.hero ?? DEFAULT_CROP);
    setAvatar(photo?.avatar ?? DEFAULT_CROP);
    setTarget("hero");
    setCaptured(null);
    setDialogError("");
    setStatus("");
    setMode("edit");
    setOpen(true);
  };

  const closeEditor = () => {
    stopStream();
    setCaptured(null);
    setDialogError("");
    setOpen(false);
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setDialogError(t("profilePhoto.errType"));
      return;
    }
    setBusy(true);
    setDialogError("");
    try {
      startDraft(await readImageFile(file));
    } catch {
      setDialogError(t("profilePhoto.errRead"));
    } finally {
      setBusy(false);
    }
  };

  const startCamera = async () => {
    stopStream();
    setCaptured(null);
    setDialogError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setMode("camera-fallback");
      return;
    }
    setMode("camera-opening");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 1280 } },
        audio: false,
      });
      streamRef.current = stream;
      setMode("camera-live");
    } catch {
      setMode("camera-fallback");
    }
  };

  const captureFrame = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    try {
      const dataUrl = canvasToJpeg(video, video.videoWidth, video.videoHeight);
      stopStream();
      setCaptured(dataUrl);
      setMode("camera-captured");
    } catch {
      setMode("camera-fallback");
    }
  };

  const useCapturedForCrop = () => {
    if (!captured) return;
    startDraft(captured);
    setCaptured(null);
  };

  const save = () => {
    if (!draftUrl) return;
    try {
      saveProfilePhoto(draftUrl, hero, avatar);
      setStatus("");
      closeEditor();
    } catch {
      setDialogError(t("profilePhoto.errStorage"));
    }
  };

  const remove = () => {
    clearProfilePhoto();
    setStatus(t("profilePhoto.removed"));
    closeEditor();
  };

  const hiddenInputs = (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={handleFile}
      />
      <input
        ref={captureInputRef}
        type="file"
        accept="image/*"
        capture="user"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={handleFile}
      />
    </>
  );

  const isCamera = mode !== "edit";
  const dialogTitle = isCamera ? t("profilePhoto.cameraTitle") : t("profilePhoto.editTitle");

  const dialog = (
    <Dialog open={open} onClose={closeEditor} title={dialogTitle}>
      <div className="stack">
        {mode === "edit" ? (
          <>
            {draftUrl ? (
              <div className="stack-sm">
                <div className="chips" role="group" aria-label={t("profilePhoto.targetLabel")}>
                  {(["hero", "avatar"] as Target[]).map((k) => (
                    <button
                      key={k}
                      type="button"
                      className="chip crop-target"
                      aria-pressed={target === k}
                      onClick={() => setTarget(k)}
                    >
                      <span className="crop-target-thumb" data-round={k === "avatar" || undefined} aria-hidden="true">
                        <CroppedPhoto src={draftUrl} crop={k === "hero" ? hero : avatar} alt="" />
                      </span>
                      {k === "hero" ? t("profilePhoto.targetHero") : t("profilePhoto.targetAvatar")}
                    </button>
                  ))}
                </div>
                {target === "hero" ? (
                  <CropFrame
                    key="hero"
                    src={draftUrl}
                    crop={hero}
                    onChange={setHero}
                    aspect={heroAspect}
                    guide={isPhone ? t("profilePhoto.cardsStart") : undefined}
                    label={t("profilePhoto.cropPreview")}
                  />
                ) : (
                  <CropFrame
                    key="avatar"
                    src={draftUrl}
                    crop={avatar}
                    onChange={setAvatar}
                    aspect="1 / 1"
                    round
                    label={t("profilePhoto.avatarPreview")}
                  />
                )}
              </div>
            ) : (
              <div className="row" style={{ gap: "var(--s4)" }}>
                <span className="avatar avatar-lg" aria-hidden="true">
                  {initials(name)}
                </span>
                <p className="muted">{t("profilePhoto.emptyHint")}</p>
              </div>
            )}

            {busy ? (
              <p className="loading-line" role="status">
                <span className="spinner" aria-hidden="true" />
                {t("profilePhoto.processing")}
              </p>
            ) : null}

            {dialogError ? (
              <p className="error-text" role="alert">
                {dialogError}
              </p>
            ) : null}

            <div className="btn-row">
              <button type="button" className="btn btn-secondary btn-small" disabled={busy} onClick={() => fileInputRef.current?.click()}>
                <Icon name="image" width={18} height={18} />
                {t("profilePhoto.choose")}
              </button>
              <button type="button" className="btn btn-ghost btn-small" disabled={busy} onClick={startCamera}>
                <Icon name="camera" width={18} height={18} />
                {t("profilePhoto.take")}
              </button>
              {photo ? (
                <button type="button" className="btn btn-danger btn-small" disabled={busy} onClick={remove}>
                  {t("profilePhoto.remove")}
                </button>
              ) : null}
            </div>

            <div className="btn-row" style={{ justifyContent: "flex-end" }}>
              <button type="button" className="btn btn-ghost" onClick={closeEditor}>
                {t("common.cancel")}
              </button>
              {draftUrl ? (
                <button type="button" className="btn btn-primary" disabled={busy} onClick={save}>
                  {t("profilePhoto.save")}
                </button>
              ) : null}
            </div>
          </>
        ) : null}

        {mode === "camera-opening" ? (
          <p className="loading-line" role="status">
            <span className="spinner" aria-hidden="true" />
            {t("profilePhoto.cameraOpening")}
          </p>
        ) : null}

        {mode === "camera-live" ? (
          <div className="camera-frame">
            <video ref={videoRef} playsInline muted autoPlay aria-label={t("profilePhoto.cameraPreview")} />
          </div>
        ) : null}

        {mode === "camera-captured" && captured ? (
          <div className="camera-frame">
            {/* eslint-disable-next-line @next/next/no-img-element -- temporary camera capture data URL */}
            <img src={captured} alt={t("profilePhoto.capturedPreview")} />
          </div>
        ) : null}

        {mode === "camera-fallback" ? <p className="notice">{t("profilePhoto.cameraFallback")}</p> : null}

        {isCamera ? (
          <div className="btn-row">
            {mode === "camera-live" ? (
              <button type="button" className="btn btn-primary" onClick={captureFrame}>
                <Icon name="camera" width={18} height={18} />
                {t("profilePhoto.cameraCapture")}
              </button>
            ) : null}

            {mode === "camera-captured" ? (
              <>
                <button type="button" className="btn btn-primary" onClick={useCapturedForCrop}>
                  {t("profilePhoto.cameraUse")}
                </button>
                <button type="button" className="btn btn-ghost" onClick={startCamera}>
                  {t("profilePhoto.cameraRetake")}
                </button>
              </>
            ) : null}

            {mode === "camera-fallback" ? (
              <>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    captureInputRef.current?.click();
                    setMode("edit");
                  }}
                >
                  <Icon name="camera" width={18} height={18} />
                  {t("profilePhoto.cameraDevice")}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    fileInputRef.current?.click();
                    setMode("edit");
                  }}
                >
                  <Icon name="image" width={18} height={18} />
                  {t("profilePhoto.choose")}
                </button>
              </>
            ) : null}

            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                stopStream();
                setCaptured(null);
                setMode("edit");
              }}
            >
              {t("common.cancel")}
            </button>
          </div>
        ) : null}
      </div>
    </Dialog>
  );

  return { photo, status, openEditor, hiddenInputs, dialog };
}

/** Beranda: the photo as the backdrop of the first screen, with the name and the edit button. */
export function ProfileBanner({ name, levelLabel }: { name: string; levelLabel: string }) {
  const { t } = useI18n();
  const editor = usePhotoEditor(name);

  // Lets the header sit over the photo. Set only while Beranda is on screen: Next keeps
  // pages you left in the tree (hidden), so a CSS :has() check would leak to other pages.
  useEffect(() => {
    document.body.dataset.page = "home";
    return () => {
      delete document.body.dataset.page;
    };
  }, []);

  return (
    <section
      className="profile-hero"
      data-has-photo={editor.photo ? "true" : "false"}
      aria-label={t("profilePhoto.sectionLabel")}
    >
      {/* On phones this layer runs the full screen behind the cards; CSS blurs and fades its lower part. */}
      <div className="profile-backdrop">
        {editor.photo ? (
          <>
            <CroppedPhoto
              src={editor.photo.dataUrl}
              crop={editor.photo.hero}
              alt={t("profilePhoto.alt", { name })}
              className="profile-hero-img"
            />
            {/* eslint-disable-next-line @next/next/no-img-element -- blurred copy for the fade, decorative */}
            <img
              src={editor.photo.dataUrl}
              alt=""
              aria-hidden="true"
              className="profile-backdrop-blur"
              style={photoCropStyle(editor.photo.hero)}
            />
          </>
        ) : (
          <div className="profile-hero-empty" aria-hidden="true">
            <span className="profile-hero-initials">{initials(name)}</span>
          </div>
        )}
        <div className="profile-backdrop-fade" aria-hidden="true" />
      </div>

      <div className="profile-hero-scrim">
        <div className="profile-hero-identity">
          <p className="label profile-hero-level">{levelLabel}</p>
          <p className="display profile-hero-name">{name}</p>
          {editor.status ? (
            <p className="small profile-hero-status" role="status">
              {editor.status}
            </p>
          ) : null}
        </div>

        <button type="button" className="btn btn-small hero-edit-btn" onClick={editor.openEditor}>
          {t("profilePhoto.edit")}
        </button>
      </div>

      {editor.hiddenInputs}
      {editor.dialog}
    </section>
  );
}

/** Account settings: the round photo and the edit button. */
export function ProfilePhotoField({ name }: { name: string }) {
  const { t } = useI18n();
  const editor = usePhotoEditor(name);

  return (
    <section className="panel stack" style={{ maxWidth: 640 }} aria-labelledby="account-photo-heading">
      <h2 id="account-photo-heading" className="h2">
        {t("profilePhoto.sectionLabel")}
      </h2>
      <div className="row" style={{ gap: "var(--s4)" }}>
        <PlayerAvatar name={name} size="lg" />
        <button type="button" className="btn btn-ghost btn-small" onClick={editor.openEditor}>
          {t("profilePhoto.edit")}
        </button>
      </div>
      {editor.status ? (
        <p className="notice" role="status">
          {editor.status}
        </p>
      ) : null}
      {editor.hiddenInputs}
      {editor.dialog}
    </section>
  );
}
