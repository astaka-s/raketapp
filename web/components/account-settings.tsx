"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { ME, cities, distanceKm, playerById, venues, type CityId } from "@/lib/data";
import { RADIUS_CHOICES, saveArea, useMyArea } from "@/lib/store";
import { ProfilePhotoField } from "./profile-photo";

/** The player's profile photo, city and how far they will travel; every venue list follows the area. */
export function AccountSettings() {
  const { area } = useMyArea();
  const me = playerById(ME)!;
  return (
    <div className="stack-lg">
      <ProfilePhotoField name={me.name} />
      {/* Keyed so the form restarts from saved values once they load in the browser. */}
      <AreaForm key={`${area.city}:${area.radiusKm}`} city={area.city} radiusKm={area.radiusKm} />
    </div>
  );
}

function AreaForm({ city: savedCity, radiusKm: savedRadius }: { city: CityId; radiusKm: number }) {
  const { t } = useI18n();
  const [city, setCity] = useState<CityId>(savedCity);
  const [radiusKm, setRadiusKm] = useState(savedRadius);
  const [saved, setSaved] = useState(false);
  const centre = cities.find((c) => c.id === city)!;
  const limit = radiusKm || 10;
  const preview = venues
    .map((v) => ({ v, km: distanceKm(centre, v) }))
    .filter((x) => x.km <= limit)
    .sort((a, b) => a.km - b.km);

  return (
    <form
      className="panel stack-lg"
      style={{ maxWidth: 640 }}
      onSubmit={(e) => {
        e.preventDefault();
        saveArea({ city, radiusKm });
        setSaved(true);
      }}
    >
      <div className="stack-sm">
        <h2 className="h2">{t("account.locationTitle")}</h2>
        <p className="muted">{t("account.locationIntro")}</p>
      </div>
      <div className="field" style={{ maxWidth: 360 }}>
        <label htmlFor="acc-city">{t("account.city")}</label>
        <select
          id="acc-city"
          className="select"
          value={city}
          onChange={(e) => {
            setCity(e.target.value as CityId);
            setSaved(false);
          }}
        >
          {cities.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <fieldset className="stack-sm">
        <legend>{t("account.radius")}</legend>
        <div className="chips">
          {RADIUS_CHOICES.map((r) => (
            <label key={r} className="chip">
              <input
                type="radio"
                name="radius"
                checked={radiusKm === r}
                onChange={() => {
                  setRadiusKm(r);
                  setSaved(false);
                }}
              />
              {r === 0 ? t("account.cityOnly") : t("account.withinKm", { km: r })}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="stack-sm">
        <h3 className="h3">
          {preview.length === 1 ? t("account.previewTitleOne") : t("account.previewTitle", { n: preview.length })}
        </h3>
        {preview.length === 0 ? (
          <p className="muted">{t("account.previewNone")}</p>
        ) : (
          <ul className="list">
            {preview.map(({ v, km }) => (
              <li key={v.id} className="row-between">
                <span>
                  {v.name}, {v.area}
                </span>
                <span className="small muted">{t("account.kmAway", { km: Math.max(1, Math.round(km)) })}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {saved ? (
        <p className="notice" role="status">
          {t("account.saved")}
        </p>
      ) : null}
      <div>
        <button type="submit" className="btn btn-primary">
          {t("account.save")}
        </button>
      </div>
    </form>
  );
}
