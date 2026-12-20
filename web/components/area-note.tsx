"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/client";
import { useMyArea } from "@/lib/store";

/** Says which area the venue lists are filtered to, with the way to change it. */
/** The player's search area with a link to change it. `inline` drops the paragraph so it can sit in a sentence. */
export function AreaNote({ inline }: { inline?: boolean } = {}) {
  const { t, locale } = useI18n();
  const { area, city } = useMyArea();
  const body = (
    <>
      {area.radiusKm === 0
        ? t(inline ? "account.areaCityShort" : "account.areaCityOnly", { city: city.name })
        : t(inline ? "account.areaRadiusShort" : "account.areaRadius", { city: city.name, km: area.radiusKm })}{" "}
      <Link href={`/${locale}/player/account`}>{t("account.change")}</Link>
    </>
  );
  return inline ? body : <p className="small muted">{body}</p>;
}
