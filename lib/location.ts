// The same rule is checked again in the database (is_map_link)
const LINK = /https:\/\/(?:(?:www\.)?google\.(?:com|lk|com\.[a-z]{2}|co\.[a-z]{2})\/maps[/?]|maps\.google\.(?:com|lk|com\.[a-z]{2}|co\.[a-z]{2})\/|maps\.app\.goo\.gl\/|goo\.gl\/maps\/)[^\s<>"]+/i;
const POINT = /^\s*(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)\s*$/;

export const pointLink = (lat: number, lng: number) => `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`;

/** Finds a Google Maps link in whatever was pasted: a link, a share message with a link in it, or plain coordinates. */
export function readLocation(text: string): string | null {
  const p = text.match(POINT);
  if (p && Math.abs(+p[1]) <= 90 && Math.abs(+p[2]) <= 180) return pointLink(+p[1], +p[2]);
  const link = text.replace(/http:\/\//i, "https://").replace(/(^|\s)((?:www\.google\.|maps\.google\.|maps\.app\.goo\.gl|goo\.gl\/maps))/i, "$1https://$2").match(LINK);
  if (!link || link[0].length > 1000) return null;
  // The address part of a link can be typed in capitals; the rest must stay as it is
  return link[0].replace(/^https:\/\/[^/]+/i, (h) => h.toLowerCase());
}

/** For an exact point, opens directions so the distance shows straight away; other links open as they are. */
export function openLink(url: string) {
  const m = url.match(/[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/);
  return m ? `https://www.google.com/maps/dir/?api=1&destination=${m[1]},${m[2]}` : url;
}
