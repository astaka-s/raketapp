import { getI18n } from "@/i18n/server";
import { Payouts } from "@/components/payouts";

export async function generateMetadata({ params }: PageProps<"/[lang]/venue/payouts">) {
  const { t } = await getI18n(params);
  return { title: t("nav.venue.payouts") };
}

export default async function Page({ params }: PageProps<"/[lang]/venue/payouts">) {
  const { t } = await getI18n(params);
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="display">{t("payouts.pageTitle")}</h1>
          <p className="muted">{t("payouts.intro")}</p>
        </div>
      </div>
      <Payouts />
    </div>
  );
}
