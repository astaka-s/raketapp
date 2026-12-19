import { getI18n } from "@/i18n/server";
import { BookSearch } from "@/components/book-search";

export async function generateMetadata({ params }: PageProps<"/[lang]/player/book">) {
  const { t } = await getI18n(params);
  return { title: t("nav.player.book") };
}

export default async function BookPage({ params }: PageProps<"/[lang]/player/book">) {
  const { t } = await getI18n(params);
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="display">{t("book.title")}</h1>
          <p className="muted">{t("book.intro")}</p>
        </div>
      </div>
      <BookSearch />
    </div>
  );
}
