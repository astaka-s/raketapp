import { getI18n } from "@/i18n/server";
import { PaymentSettings } from "@/components/payment-settings";

export async function generateMetadata({ params }: PageProps<"/[lang]/venue/settings">) {
  const { t } = await getI18n(params);
  return { title: t("nav.venue.paymentRules") };
}

export default async function Page({ params }: PageProps<"/[lang]/venue/settings">) {
  const { t } = await getI18n(params);
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="display">{t("settings.pageTitle")}</h1>
          <p className="muted">{t("settings.intro")}</p>
        </div>
      </div>
      <PaymentSettings />
    </div>
  );
}
