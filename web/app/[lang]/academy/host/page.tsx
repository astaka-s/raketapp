import { getI18n } from "@/i18n/server";
import { HostHub } from "@/components/host-hub";

export async function generateMetadata({ params }: PageProps<"/[lang]/academy/host">) {
  const { t } = await getI18n(params);
  return { title: t("host.title") };
}

export default async function Page({ params }: PageProps<"/[lang]/academy/host">) {
  const { t } = await getI18n(params);
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="display">{t("host.title")}</h1>
          <p className="muted">{t("host.intro")}</p>
        </div>
      </div>
      <HostHub role="academy" />
    </div>
  );
}
