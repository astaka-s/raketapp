"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/client";
import { useMyArea } from "@/lib/store";

/** Says which area the venue lists are filtered to, with the way to change it. */
export function AreaNote() {
  const { t, locale } = useI18n();
  const { area, city } = useMyArea();
  return (
    <p className="small muted">
      {area.radiusKm === 0
        ? t("account.areaCityOnly", { city: city.name })
        : t("account.areaRadius", { city: city.name, km: area.radiusKm })}{" "}
      <Link href={`/${locale}/player/account`}>{t("account.change")}</Link>
    </p>
  );
}
