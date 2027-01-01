import { clamp } from "./stats.ts";
import { yearDay } from "./days.ts";
const R = Math.PI / 180;

export type Roof = { lat: number; tilt: number; azimuth: number; elevation?: number };

/** Sunlight on the panels over one cloudless day, in kWh per square metre. This is also the hours a panel would run at full size.
 *  Sun position: Cooper's formula. Light through clear air: Haurwitz for the whole sky, Meinel for the direct beam. Azimuth is degrees from north, 180 is south. */
export function clearDay(roof: Roof, day: number): number {
  const n = yearDay(day) + 1, dec = 23.45 * R * Math.sin(2 * Math.PI * (284 + n) / 365), lat = roof.lat * R, tilt = roof.tilt * R, az = roof.azimuth * R;
  const space = 1 + 0.033 * Math.cos(2 * Math.PI * n / 365), thin = Math.exp(-(roof.elevation ?? 0) / 8434), step = 1 / 6;
  let total = 0;
  for (let h = -12 + step / 2; h < 12; h += step) {
    const w = h * 15 * R, up = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(w);
    if (up <= 0.01) continue;
    const east = -Math.cos(dec) * Math.sin(w), north = Math.cos(lat) * Math.sin(dec) - Math.sin(lat) * Math.cos(dec) * Math.cos(w);
    const all = 1098 * space * up * Math.exp(-0.059 / up), beam = Math.min(all / up, 1353 * space * 0.7 ** ((thin / up) ** 0.678)), sky = Math.max(0, all - beam * up);
    const hit = clamp(up * Math.cos(tilt) + (east * Math.sin(az) + north * Math.cos(az)) * Math.sin(tilt), 0, 1);
    total += (beam * hit + sky * (1 + Math.cos(tilt)) / 2 + all * 0.2 * (1 - Math.cos(tilt)) / 2) * step / 1000;
  }
  return total;
}

/** Distance in km. */
export function apart(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const h = Math.sin((b.lat - a.lat) * R / 2) ** 2 + Math.cos(a.lat * R) * Math.cos(b.lat * R) * Math.sin((b.lon - a.lon) * R / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
