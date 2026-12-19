import type { Metadata } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
import { notFound } from "next/navigation";
import { I18nProvider } from "@/i18n/client";
import { isLocale, locales } from "@/i18n/config";
import { makeT } from "@/i18n/translate";
import { AppHeader, RoleNav, SampleNote } from "@/components/shell";
import "../globals.css";

const barlow = Barlow({
  variable: "--font-barlow",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const barlowCondensed = Barlow_Condensed({
  variable: "--font-barlow-condensed",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  const t = makeT(isLocale(lang) ? lang : "id");
  return {
    title: { template: `%s · RaketAcademy`, default: "RaketAcademy" },
    description: t("meta.description"),
  };
}

// Sets the theme before first paint so there is no flash; reads only a saved "light" or "dark".
const themeScript = `(function(){try{var t=localStorage.getItem("ra-theme");if(t!=="light"&&t!=="dark"){t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.dataset.theme=t}catch(e){}})()`;

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = makeT(lang);

  return (
    <html lang={lang} className={`${barlow.variable} ${barlowCondensed.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <I18nProvider locale={lang}>
          <a href="#main" className="skip-link">
            {t("shell.skip")}
          </a>
          <AppHeader />
          <SampleNote />
          <RoleNav />
          <main id="main">{children}</main>
        </I18nProvider>
      </body>
    </html>
  );
}
