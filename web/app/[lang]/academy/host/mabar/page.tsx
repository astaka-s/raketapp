import { getI18n } from "@/i18n/server";
import { HostMabarPage } from "@/components/host-hub";

export async function generateMetadata({ params }: PageProps<"/[lang]/academy/host/mabar">) {
  const { t } = await getI18n(params);
  return { title: t("host.newMabar") };
}

export default async function Page({ params }: PageProps<"/[lang]/academy/host/mabar">) {
  const { t } = await getI18n(params);
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="display">{t("host.newMabar")}</h1>
          <p className="muted">{t("host.newMabarIntro")}</p>
        </div>
      </div>
      <HostMabarPage role="academy" />
    </div>
  );
}
