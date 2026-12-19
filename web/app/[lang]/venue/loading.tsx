"use client";

import { useI18n } from "@/i18n/client";
import { LoadingLine } from "@/components/states";

export default function Loading() {
  const { t } = useI18n();
  return (
    <div className="page">
      <LoadingLine text={t("states.loadingPage")} />
    </div>
  );
}
