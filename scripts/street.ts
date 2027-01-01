import { writeFileSync } from "node:fs";
import { iso, num } from "../src/engine/days.ts";
import { trackFleet, type Unit } from "../src/engine/expect.ts";
import { lost } from "../src/engine/lost.ts";
import { reason } from "../src/engine/reason.ts";
import { clearDay } from "../src/engine/sun.ts";
import { look } from "../src/engine/watch.ts";

/** The street on the home page: five made-up houses, five things that go wrong at the middle one, and what the engine says on every day after. Run with `npm run street`; a test checks that the saved answers are still the engine's. */
export const DAYS = 45, BEGAN = num("2026-05-20"), KW = [7.2, 5.8, 8, 6.4, 7.6];
export type Kind = "string" | "tree" | "inverter" | "internet" | "street";
export const KINDS: Kind[] = ["string", "tree", "inverter", "internet", "street"];
export type Day = { sun: number; made: (number | null)[]; state: string; level: number | null; since: number | null; reason: string | null; low: number; high: number; area: boolean };
function dice(seed: number) { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function street(kind: Kind, days: number[] = Array.from({ length: DAYS + 1 }, (_, i) => i)): Day[] {
  const roll = dice(41), gauss = () => Math.sqrt(-2 * Math.log(1 - roll())) * Math.cos(2 * Math.PI * roll()), first = BEGAN - 3 * 365, n = 3 * 365 + DAYS + 1; let x = 0;
  const sky = Array.from({ length: n }, () => { x = 0.35 * x + 0.95 * gauss(); return Math.max(0.12, Math.min(1, 1.06 / (1 + Math.exp(-1.8 * x - 1.7)))); });
  const units: Unit[] = KW.map((kw, i) => ({ id: String(i), lat: 38.6 + i / 100, lon: -100.9, kw, tilt: 22, azimuth: 180, first, peak: undefined, kwh: sky.map((w, d) => {
    const clear = clearDay({ lat: 38.6, tilt: 22, azimuth: 180 }, first + d) * kw * 0.77 * w * (1 + 0.035 * gauss()), at = first + d - BEGAN; let y: number | null = clear;
    if (at >= 0 && (i === 2 || kind === "street")) y = kind === "string" ? clear * 0.62 : kind === "tree" ? clear * (1 - 0.4 * Math.min(1, at / 25) * Math.min(1, Math.max(0, (w - 0.2) / 0.6))) : kind === "internet" ? null : 0;
    return y === null ? null : Math.round(y * 10) / 10;
  }) }));
  return days.map((d) => {
    // Only what was known on that day.
    const end = BEGAN + d, all = trackFleet(units.map((u) => ({ ...u, kwh: u.kwh.slice(0, end - first + 1) })), end), t = all[2]!, l = look(t, end), down = (l.state === "low" || l.state === "silent") && l.since !== null, m = down ? lost(t, l.since!, end) : null;
    return { sun: Math.round(sky[end - first]! * 100) / 100, made: units.map((u) => u.kwh[end - first] ?? null), state: l.state, level: Number.isFinite(l.level) ? Math.round(l.level * 100) / 100 : null, since: down ? l.since! - BEGAN : null, reason: l.state === "low" ? reason(t, l.since!, end, l.over).reason : null, low: Math.round(m?.low ?? 0), high: Math.round(m?.high ?? 0), area: l.state === "area" };
  });
}
if (import.meta.main) {
  const out = Object.fromEntries(KINDS.map((k) => [k, street(k)]));
  writeFileSync(new URL("../src/app/street.json", import.meta.url), JSON.stringify(out));
  for (const k of KINDS) console.log(k, iso(BEGAN), out[k]!.map((d) => `${d.state[0]}${d.level ?? "-"}${d.since ?? ""}${d.reason ?? ""}`).join(" "));
}
