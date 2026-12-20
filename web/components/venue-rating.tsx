"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { ME, venueById } from "@/lib/data";
import { REVIEW_TAGS, ratingSummary, type ReviewTag } from "@/lib/features";
import { saveReview, useMyReviews, useVenueReviews } from "@/lib/store";
import { Dialog } from "./dialog";
import { Icon } from "./icons";

/** Average stars and count from players who played there; says so when nobody has rated yet. */
export function VenueRatingBadge({ venueId }: { venueId: string }) {
  const { t, locale } = useI18n();
  const sum = ratingSummary(useVenueReviews(), venueId);
  if (sum.avgTenths === null) return <span className="small muted">{t("venueRating.none")}</span>;
  const avg = new Intl.NumberFormat(locale === "id" ? "id-ID" : "en-GB", { minimumFractionDigits: 1 }).format(sum.avgTenths / 10);
  return (
    <span className="venue-rating small">
      <Icon name="star" width={16} height={16} className="venue-rating-star" />
      <strong>{avg}</strong>
      <span className="muted">{t("venueRating.count", { n: sum.count })}</span>
      {sum.topTags.length ? (
        <span className="muted">· {sum.topTags.map((tag) => t(`venueRating.tags.${tag}`)).join(", ")}</span>
      ) : null}
    </span>
  );
}

/** One rating per match the player played; editing replaces it. */
export function RateVenueButton({ venueId, matchId }: { venueId: string; matchId: string }) {
  const { t } = useI18n();
  const id = `vr-${matchId}`;
  const existing = useMyReviews().find((r) => r.id === id);
  const [open, setOpen] = useState(false);
  const [stars, setStars] = useState(existing?.stars ?? 0);
  const [tags, setTags] = useState<ReviewTag[]>(existing?.tags ?? []);
  const [error, setError] = useState("");
  const venue = venueById(venueId);

  return (
    <>
      <button type="button" className="btn btn-ghost btn-small" onClick={() => setOpen(true)}>
        {existing ? t("venueRating.yourStars", { n: existing.stars }) : t("venueRating.rate")}
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t("venueRating.title", { venue: venue?.name ?? "" })}>
        {open ? (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              if (stars < 1) {
                setError(t("venueRating.pickStars"));
                return;
              }
              saveReview({ id, venueId, playerId: ME, stars, tags, date: new Date().toISOString().slice(0, 10) });
              setOpen(false);
            }}
          >
            <fieldset className="stack-sm">
              <legend>{t("venueRating.stars")}</legend>
              <div className="star-row">
                {[1, 2, 3, 4, 5].map((n) => (
                  <label key={n} className="star-pick" data-on={n <= stars || undefined}>
                    <input
                      type="radio"
                      name="stars"
                      className="sr-only"
                      checked={stars === n}
                      onChange={() => {
                        setStars(n);
                        setError("");
                      }}
                    />
                    <Icon name="star" width={30} height={30} />
                    <span className="sr-only">{t("venueRating.starsN", { n })}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="stack-sm">
              <legend>{t("venueRating.what")}</legend>
              <div className="chips">
                {REVIEW_TAGS.map((tag) => (
                  <label key={tag} className="chip">
                    <input
                      type="checkbox"
                      checked={tags.includes(tag)}
                      onChange={() => setTags((cur) => (cur.includes(tag) ? cur.filter((x) => x !== tag) : [...cur, tag]))}
                    />
                    {t(`venueRating.tags.${tag}`)}
                  </label>
                ))}
              </div>
            </fieldset>
            {error ? (
              <p className="error-text" role="alert">
                {error}
              </p>
            ) : null}
            <button type="submit" className="btn btn-primary">
              {t("venueRating.save")}
            </button>
          </form>
        ) : null}
      </Dialog>
    </>
  );
}
