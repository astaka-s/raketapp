/**
 * Google Maps helpers: read a location from what people paste, and build map and directions links.
 * With NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY set, the map uses the Maps Embed API; without it, the
 * plain embed that needs no key.
 */

export interface LatLng {
  lat: number;
  lng: number;
}

const valid = (lat: number, lng: number) =>
  Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);

/**
 * Accepts "-6.2607, 106.8137" and the long Google Maps links: …/@-6.26,106.81,17z, ?q=-6.26,106.81,
 * ?query=…, ?ll=…, and the !3d…!4d… form in place links. Short maps.app.goo.gl links carry no
 * coordinates and return null.
 */
export function parseLocation(input: string): LatLng | null {
  const text = decodeURIComponent(input.trim());
  if (!text) return null;
  const num = "(-?\\d{1,3}(?:\\.\\d+)?)";
  const patterns = [
    new RegExp(`!3d${num}!4d${num}`),
    new RegExp(`@${num},\\s*${num}`),
    new RegExp(`[?&](?:q|query|ll|destination|center)=${num},\\s*${num}`),
    new RegExp(`^${num}\\s*[,;\\s]\\s*${num}$`),
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m) {
      const lat = Number(m[1]);
      const lng = Number(m[2]);
      if (valid(lat, lng)) return { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 };
    }
  }
  return null;
}

/** Rough box around Indonesia, to catch swapped or mistyped coordinates. */
export function inIndonesia({ lat, lng }: LatLng): boolean {
  return lat >= -11.5 && lat <= 6.5 && lng >= 94.5 && lng <= 141.5;
}

export function mapEmbedUrl({ lat, lng }: LatLng, zoom = 16): string {
  const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY;
  const q = `${lat},${lng}`;
  return key
    ? `https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(key)}&q=${q}&zoom=${zoom}`
    : `https://maps.google.com/maps?q=${q}&z=${zoom}&output=embed`;
}

export const mapOpenUrl = ({ lat, lng }: LatLng) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
export const directionsUrl = ({ lat, lng }: LatLng) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
