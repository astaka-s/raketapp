import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getI18n } from "@/i18n/server";
import { VenuePhotos } from "@/components/entity-photos";
import { VenueLocationSection } from "@/components/venue-map";
import { locales } from "@/i18n/config";
import { venueById, venues } from "@/lib/data";
import { formatTzName } from "@/lib/format";
import { VenueBooking } from "@/components/venue-booking";
import { LoadingLine } from "@/components/states";
import { VenueRatingBadge } from "@/components/venue-rating";

export function generateStaticParams() {
  return locales.flatMap((lang) => venues.map((v) => ({ lang, venueId: v.id })));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/player/book/[venueId]">) {
  const { venueId } = await params;
  return { title: venueById(venueId)?.name ?? "" };
}

export default async function VenuePage({ params }: PageProps<"/[lang]/player/book/[venueId]">) {
  const { t, locale } = await getI18n(params);
  const { venueId } = await params;
  const venue = venueById(venueId);
  if (!venue) notFound();

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p>
            <Link href={`/${locale}/player/book`}>{t("book.backToVenues")}</Link>
          </p>
          <h1 className="display" style={{ marginTop: "var(--s3)" }}>
            {venue.name}
          </h1>
          <p className="muted">
            {venue.area} · {formatTzName(venue.timezone, locale)}
          </p>
          <p>
            <VenueRatingBadge venueId={venue.id} />
          </p>
        </div>
      </div>
      <VenuePhotos venueId={venue.id} />
      <VenueLocationSection venueId={venue.id} />
      <Suspense fallback={<LoadingLine text={t("book.loadingSlots")} />}>
        <VenueBooking venue={venue} />
      </Suspense>
    </div>
  );
}
