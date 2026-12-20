import { Suspense } from "react";
import { getI18n } from "@/i18n/server";
import { CompetitionManager } from "@/components/competition-manager";
import { LoadingLine } from "@/components/states";

export async function generateMetadata({ params }: PageProps<"/[lang]/player/competitions/manage">) {
  const { t } = await getI18n(params);
  return { title: t("nav.player.competitions") };
}

export default async function Page({ params }: PageProps<"/[lang]/player/competitions/manage">) {
  const { t } = await getI18n(params);
  return (
    <div className="page">
      <Suspense fallback={<LoadingLine text={t("states.loadingPage")} />}>
        <CompetitionManager role="player" />
      </Suspense>
    </div>
  );
}
