import { getI18n } from "@/i18n/server";
import { AccountSettings } from "@/components/account-settings";

export async function generateMetadata({ params }: PageProps<"/[lang]/player/account">) {
  const { t } = await getI18n(params);
  return { title: t("nav.player.account") };
}

export default async function AccountPage({ params }: PageProps<"/[lang]/player/account">) {
  const { t } = await getI18n(params);
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="display">{t("account.title")}</h1>
          <p className="muted">{t("account.intro")}</p>
        </div>
      </div>
      <AccountSettings />
    </div>
  );
}
