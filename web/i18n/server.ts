import { notFound } from "next/navigation";
import { isLocale, type Locale } from "./config";
import { makeT, type TFunction } from "./translate";

/** Resolves the `[lang]` route param for server components. */
export async function getI18n(
  params: Promise<{ lang: string }>,
): Promise<{ locale: Locale; t: TFunction }> {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return { locale: lang, t: makeT(lang) };
}
