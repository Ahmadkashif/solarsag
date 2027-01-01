/** A place on the map as people copy it: "38.6, -100.9", "38.6 -100.9" or "38.6° N, 100.9° W". Null when nothing was given. */
export function spot(text: string): { lat: number; lon: number } | null {
  const t = text.trim(); if (!t) return null;
  const m = /^([-+\u2212]?\d+(?:\.\d+)?)\s*°?\s*([NS])?\s*[,;\s]\s*([-+\u2212]?\d+(?:\.\d+)?)\s*°?\s*([EW])?$/i.exec(t);
  if (!m) throw new Error("Give latitude and longitude as two figures with a comma, such as 38.6, -100.9.");
  const n = (s: string, side?: string) => { const v = Number(s.replace("\u2212", "-")); return /[sw]/i.test(side ?? "") ? -Math.abs(v) : v; }, lat = n(m[1]!, m[2]), lon = n(m[3]!, m[4]);
  if (Math.abs(lat) > 66) throw new Error("Latitude comes first and is between -66 and 66.");
  if (Math.abs(lon) > 180) throw new Error("Longitude is between -180 and 180.");
  return { lat, lon };
}
/** The five digits that say the area. */
export const zip5 = (zip: string) => zip.trim().slice(0, 5);
