import { yearDay } from "./days.ts";
import type { Track } from "./expect.ts";
import { mean } from "./stats.ts";

/** Error that does not shrink with more days: the neighbours are not this roof. Chosen on the tuning systems so that nine ranges in ten hold the true loss. */
export const DRIFT: Record<Track["basis"], number> = { many: 0.07, two: 0.09, alone: 0.12 };
export type Lost = { low: number; mid: number; high: number; days: number; normal: number; made: number };

/** What a cloudy-and-clear average day gives at this time of year, against a clear one. Only needed without neighbours. */
function usual(t: Track, k: number, before: number): number {
  const r: number[] = [], d = yearDay(t.from + k);
  for (let i = Math.max(0, (t.starts.findLast((x) => x <= t.from + before) ?? t.from) - t.from); i < before; i++) {
    const gap = Math.abs(yearDay(t.from + i) - d), y = t.made[i]! / t.expected[i]!;
    if (Math.min(gap, 365 - gap) <= 20 && y > 0.02) r.push(Math.min(y, 1.3));
  }
  return r.length >= 10 ? mean(r) : 0.7;
}

/** kWh not made from the day the drop began to `day`, always as a range. Days with no figure are left out, because nobody knows what happened on them. A row that says 0 counts. */
export function lost(t: Track, since: number, day: number, drift = DRIFT): Lost {
  let normal = 0, made = 0, days = 0; const a = Math.max(0, since - t.from), b = day - t.from;
  for (let i = a; i <= b; i++) {
    const y = t.made[i]!; let e = t.expected[i]!;
    if (!(y >= 0) || !(e >= 0)) continue;
    if (t.basis === "alone") e *= usual(t, i, a);
    normal += e; made += y; days++;
  }
  const err = 1.64 * Math.hypot(t.scatter / Math.sqrt(Math.max(1, days)), drift[t.basis]) * normal, mid = normal - made;
  return { low: Math.max(0, mid - err), mid: Math.max(0, mid), high: Math.max(0, mid + err), days, normal, made };
}
