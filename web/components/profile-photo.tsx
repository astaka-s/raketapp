"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/client";
import { initials } from "@/lib/format";
import { clearProfilePhoto, saveProfilePhoto, useProfilePhoto } from "@/lib/store";
import { Dialog } from "./dialog";
import { Icon } from "./icons";

const MAX_DIM = 960;
const JPEG_QUALITY = 0.85;

function canvasToJpeg(source: CanvasImageSource, width: number, height: number): string {
  const scale = Math.min(1, MAX_DIM / Math.max(width, height));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas_unavailable");
  ctx.drawImage(source, 0, 0, w, h);
  return canvas.toDataURL("image/jpeg", JPEG_QUALITY);
}

function readImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read_failed"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("decode_failed"));
      img.onload = () => {
        try {
          resolve(canvasToJpeg(img, img.naturalWidth, img.naturalHeight));
        } catch {
          reject(new Error("encode_failed"));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

type AvatarSize = "sm" | "md" | "lg";
const AVATAR_PX: Record<AvatarSize, number> = { sm: 40, md: 56, lg: 76 };

/** Reusable avatar for the current player: saved photo when set, initials otherwise. */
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
  const px = AVATAR_PX[size];

  if (photo) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element -- localStorage data URL cannot use next/image */
      <img
        src={photo}
        alt={t("profilePhoto.alt", { name })}
        width={px}
        height={px}
        className={`avatar avatar-photo avatar-${size}`}
        data-on-court={onCourt || undefined}
      />
    );
  }

  return (
    <span
      className={`avatar avatar-${size}`}
      data-on-court={onCourt || undefined}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}

function usePhotoEditor() {
  const { t } = useI18n();
  const photo = useProfilePhoto();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const captureInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraState, setCameraState] = useState<"opening" | "live" | "captured" | "fallback">("opening");
  const [captured, setCaptured] = useState<string | null>(null);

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
    if (cameraOpen && cameraState === "live" && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [cameraOpen, cameraState]);

  const persist = (dataUrl: string) => {
    try {
      saveProfilePhoto(dataUrl);
      setError("");
      setStatus(t("profilePhoto.updated"));
      return true;
    } catch {
      setStatus("");
      setError(t("profilePhoto.errStorage"));
      return false;
    }
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setStatus("");
      setError(t("profilePhoto.errType"));
      return;
    }
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const dataUrl = await readImageFile(file);
      persist(dataUrl);
    } catch {
      setError(t("profilePhoto.errRead"));
    } finally {
      setBusy(false);
    }
  };

  const startCamera = async () => {
    stopStream();
    setCaptured(null);
    setError("");
    setStatus("");
    setCameraOpen(true);

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraState("fallback");
      return;
    }

    setCameraState("opening");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 960 }, height: { ideal: 960 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraState("live");
    } catch {
      setCameraState("fallback");
    }
  };

  const closeCamera = () => {
    stopStream();
    setCaptured(null);
    setCameraOpen(false);
  };

  const captureFrame = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    try {
      const dataUrl = canvasToJpeg(video, video.videoWidth, video.videoHeight);
      stopStream();
      setCaptured(dataUrl);
      setCameraState("captured");
    } catch {
      setCameraState("fallback");
    }
  };

  const useCaptured = () => {
    if (!captured) return;
    if (persist(captured)) closeCamera();
  };

  const remove = () => {
    clearProfilePhoto();
    setError("");
    setStatus(t("profilePhoto.removed"));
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

  const cameraDialog = (
    <Dialog open={cameraOpen} onClose={closeCamera} title={t("profilePhoto.cameraTitle")}>
      <div className="stack">
        {cameraState === "opening" ? (
          <p className="loading-line" role="status">
            <span className="spinner" aria-hidden="true" />
            {t("profilePhoto.cameraOpening")}
          </p>
        ) : null}

        {cameraState === "live" ? (
          <div className="camera-frame">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              aria-label={t("profilePhoto.cameraPreview")}
            />
          </div>
        ) : null}

        {cameraState === "captured" && captured ? (
          <div className="camera-frame">
            {/* eslint-disable-next-line @next/next/no-img-element -- temporary camera capture data URL */}
            <img src={captured} alt={t("profilePhoto.capturedPreview")} />
          </div>
        ) : null}

        {cameraState === "fallback" ? (
          <p className="notice">{t("profilePhoto.cameraFallback")}</p>
        ) : null}

        <div className="btn-row">
          {cameraState === "live" ? (
            <button type="button" className="btn btn-primary" onClick={captureFrame}>
              <Icon name="camera" width={18} height={18} />
              {t("profilePhoto.cameraCapture")}
            </button>
          ) : null}

          {cameraState === "captured" ? (
            <>
              <button type="button" className="btn btn-primary" onClick={useCaptured}>
                {t("profilePhoto.cameraUse")}
              </button>
              <button type="button" className="btn btn-ghost" onClick={startCamera}>
                {t("profilePhoto.cameraRetake")}
              </button>
            </>
          ) : null}

          {cameraState === "fallback" ? (
            <>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  closeCamera();
                  captureInputRef.current?.click();
                }}
              >
                <Icon name="camera" width={18} height={18} />
                {t("profilePhoto.cameraDevice")}
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  closeCamera();
                  fileInputRef.current?.click();
                }}
              >
                <Icon name="image" width={18} height={18} />
                {t("profilePhoto.choose")}
              </button>
            </>
          ) : null}

          <button type="button" className="btn btn-ghost" onClick={closeCamera}>
            {t("common.cancel")}
          </button>
        </div>
      </div>
    </Dialog>
  );

  return {
    photo,
    busy,
    status,
    error,
    openPicker: () => fileInputRef.current?.click(),
    startCamera,
    remove,
    hiddenInputs,
    cameraDialog,
  };
}

/** Upper-half portrait banner on Beranda with upload and camera capture controls. */
export function ProfileBanner({ name, levelLabel }: { name: string; levelLabel: string }) {
  const { t } = useI18n();
  const editor = usePhotoEditor();

  return (
    <section
      className="profile-hero"
      data-has-photo={editor.photo ? "true" : "false"}
      aria-label={t("profilePhoto.sectionLabel")}
    >
      {editor.photo ? (
        /* eslint-disable-next-line @next/next/no-img-element -- localStorage data URL cannot use next/image */
        <img
          src={editor.photo}
          alt={t("profilePhoto.alt", { name })}
          width={960}
          height={540}
          className="profile-hero-img"
        />
      ) : (
        <div className="profile-hero-empty" aria-hidden="true">
          <span className="profile-hero-initials">{initials(name)}</span>
        </div>
      )}

      <div className="profile-hero-scrim">
        <div className="profile-hero-identity">
          <p className="label profile-hero-level">{levelLabel}</p>
          <p className="display profile-hero-name">{name}</p>
          {!editor.photo ? <p className="small profile-hero-hint">{t("profilePhoto.emptyHint")}</p> : null}
          {editor.busy ? (
            <p className="small profile-hero-hint" role="status">
              {t("profilePhoto.processing")}
            </p>
          ) : null}
          {editor.status ? (
            <p className="small profile-hero-status" role="status">
              {editor.status}
            </p>
          ) : null}
          {editor.error ? (
            <p className="small profile-hero-error" role="alert">
              {editor.error}
            </p>
          ) : null}
        </div>

        <div className="btn-row profile-hero-actions">
          <button type="button" className="btn hero-btn" disabled={editor.busy} onClick={editor.openPicker}>
            <Icon name="image" width={18} height={18} />
            {t("profilePhoto.choose")}
          </button>
          <button type="button" className="btn hero-btn" disabled={editor.busy} onClick={editor.startCamera}>
            <Icon name="camera" width={18} height={18} />
            {t("profilePhoto.take")}
          </button>
          {editor.photo ? (
            <button type="button" className="btn hero-btn-ghost" disabled={editor.busy} onClick={editor.remove}>
              {t("profilePhoto.remove")}
            </button>
          ) : null}
        </div>
      </div>

      {editor.hiddenInputs}
      {editor.cameraDialog}
    </section>
  );
}

/** Compact profile photo editor for Account settings. */
export function ProfilePhotoField({ name }: { name: string }) {
  const { t } = useI18n();
  const editor = usePhotoEditor();

  return (
    <section className="panel stack" style={{ maxWidth: 640 }} aria-labelledby="account-photo-heading">
      <div className="stack-sm">
        <h2 id="account-photo-heading" className="h2">
          {t("profilePhoto.sectionLabel")}
        </h2>
        {!editor.photo ? <p className="muted">{t("profilePhoto.emptyHint")}</p> : null}
      </div>
      <div className="row" style={{ gap: "var(--s4)" }}>
        <PlayerAvatar name={name} size="lg" />
        <div className="btn-row">
          <button type="button" className="btn btn-secondary btn-small" disabled={editor.busy} onClick={editor.openPicker}>
            <Icon name="image" width={18} height={18} />
            {t("profilePhoto.choose")}
          </button>
          <button type="button" className="btn btn-ghost btn-small" disabled={editor.busy} onClick={editor.startCamera}>
            <Icon name="camera" width={18} height={18} />
            {t("profilePhoto.take")}
          </button>
          {editor.photo ? (
            <button type="button" className="btn btn-ghost btn-small" disabled={editor.busy} onClick={editor.remove}>
              {t("profilePhoto.remove")}
            </button>
          ) : null}
        </div>
      </div>
      {editor.busy ? (
        <p className="small muted" role="status">
          {t("profilePhoto.processing")}
        </p>
      ) : null}
      {editor.status ? (
        <p className="notice" role="status">
          {editor.status}
        </p>
      ) : null}
      {editor.error ? (
        <p className="error-text" role="alert">
          {editor.error}
        </p>
      ) : null}
      {editor.hiddenInputs}
      {editor.cameraDialog}
    </section>
  );
}
