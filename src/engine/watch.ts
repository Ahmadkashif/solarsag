import { levelOf, type Track } from "./expect.ts";

export type Limits = { drop: Record<Track["basis"], number>; times: number; days: number; winter: number; /** 7: still low a week later. */ hold: number; /** Days in a row, or close to it, at about half: no need to wait longer. */ sharp: number; /** How much of its own limit the second yardstick must pass. */ share: number };
/** Chosen on the tuning systems only. See docs/MEASUREMENTS.md. */
export const LIMITS: Limits = { drop: { many: 0.16, two: 0.16, alone: 0.16 }, times: 3, days: 21, winter: 1.6, hold: 7, sharp: 14, share: 0.7 };

export type State = "fine" | "low" | "silent" | "area" | "learning" | "unsure";
export type Look = { state: State; day: number; level: number; limit: number; since: number | null; /** Days the drop took to grow. 0 is from one day to the next. */ over: number };

const count = (t: Track, k: number, back: number, ok: (i: number) => boolean) => { let c = 0; for (let i = k; i > k - back && i >= 0; i--) if (ok(i)) c++; return c; };

/** A drop must pass this to be flagged. Wider for a restless system, and in the months when the sun is low and every day counts for less. */
export function limitOn(t: Track, k: number, limits = LIMITS): number {
  let top = 0; for (let i = Math.max(0, k - 364); i <= k; i += 7) top = Math.max(top, t.clear[i]!);
  return Math.min(0.5, Math.max(limits.drop[t.basis], limits.times * t.scatter / Math.sqrt(limits.days)) * Math.min(limits.winter, top / t.clear[k]!));
}

/** How a system stands on one day, using only that day and the days before it. */
export function look(t: Track, day: number, limits = LIMITS): Look {
  const k = day - t.from, none = { day, level: NaN, limit: NaN, since: null, over: 0 };
  if (k < 0 || day < t.ready || t.relearn.some(([a, b]) => day >= a && day <= b)) return { ...none, state: "learning" };
  const dead = (i: number) => !(t.made[i]! > 0.02 * t.clear[i]!), limit = limitOn(t, k, limits);
  // The whole area is down: the neighbours made next to nothing too.
  if (t.basis !== "alone" && count(t, k, 5, (i) => t.weather[i]! < 0.15) >= 4 && count(t, k, 5, (i) => !(t.made[i]! > 0.2 * t.clear[i]! * t.level)) >= 4) return { ...none, limit, state: "area" };
  // Nothing for three days while others made power. Alone, wait five.
  const wait = t.basis === "alone" ? 5 : 3;
  let back = 0; while (k - back >= 0 && dead(k - back)) back++;
  if (back >= wait && (t.basis === "alone" || count(t, k, back, (i) => t.weather[i]! > 0.2) >= wait)) return { state: "silent", day, level: 0, limit, since: day - back + 1, over: 0 };
  const own = t.solo ?? null, long = levelOf(t, k, limits.days), short = levelOf(t, k, 7), quick = levelOf(t, k, limits.sharp);
  if (Number.isNaN(long)) return own ? look(own, day, limits) : { ...none, limit, state: "unsure" };
  const week = levelOf(t, k - 7, limits.days), alone = own ? levelOf(own, k, 30) : NaN;
  const agrees = !own || Number.isNaN(alone) || alone < 1 - limits.share * limitOn(own, k, limits);
  const low = long < 1 - limit && short < 1 - 0.7 * limit && (limits.hold < 7 || week < 1 - limit * 0.9) && agrees;
  // Good days and dead days in turns. The best days still look fine, so only the neighbors can tell.
  const bad = (i: number) => t.weather[i]! > 0.35 && t.made[i]! < 0.3 * t.expected[i]!, off = own ? count(t, k, limits.days, bad) : 0, flicker = off >= 6 && off <= 15 && long < 1 - limit && count(t, k, 90, bad) >= 9 && count(t, k, limits.days, (i) => t.made[i]! > 0.8 * t.expected[i]!) >= 4;
  const sharp = t.basis !== "alone" && quick < 0.55 && short < 0.7;
  if (flicker && !sharp) {
    // It began with the first dead day that has no quiet fortnight after it.
    let first = k; for (let i = k, gap = 0; i >= 0 && gap <= 14; i--) { if (bad(i)) { first = i; gap = 0; } else gap++; }
    return { state: "low", day, level: long, limit, since: t.from + first, over: 0 };
  }
  return low || sharp ? { state: "low", day, level: sharp && !low ? quick : long, limit, ...startOf(t, k) } : { state: "fine", day, level: long, limit, since: null, over: 0 };
}

/** When the drop most likely began, and how long it took to grow. Weeks first: normal, then a slope, then a new level, whichever fits best.
 *  A quick drop is then placed on the day that best separates before from after. */
export function startOf(t: Track, k: number): { since: number | null; over: number } {
  const lo = Math.max(0, k - 400, (t.starts.findLast((x) => x <= t.from + k) ?? t.from) - t.from), x: number[] = [], w: number[] = [], at: number[] = [];
  for (let i = lo; i <= k; i++) {
    const y = t.made[i]!, e = t.expected[i]!;
    if (y >= 0 && e > 0) { const c = Math.min(1, e / (t.clear[i]! * t.level)); x.push(Math.min(y / e, 1.5)); w.push(c * c); at.push(i); }
  }
  const n = x.length; if (n < 15) return { since: null, over: 0 };
  const m = Math.floor(n / 7), v: number[] = [], g: number[] = [];
  for (let b = 0; b < m; b++) { let p = 0, q = 0; for (let i = n - (m - b) * 7, z = 0; z < 7; z++, i++) { p += w[i]! * x[i]!; q += w[i]!; } v.push(q ? p / q : 1); g.push(q); }
  let best = Infinity, from = 0, len = 0;
  for (let a = 0; a < m; a++) for (const l of [0, 3, 6, 9, 13, 17, 26, 39]) {
    if (a + l > m) continue;
    // Shape: 0 before, rising to 1. The two levels follow by least squares.
    let s0 = 0, s1 = 0, s2 = 0, t0 = 0, t1 = 0;
    for (let b = 0; b < m; b++) { const f = b < a ? 0 : l ? Math.min(1, (b - a + 0.5) / l) : 1; s0 += g[b]!; s1 += g[b]! * f; s2 += g[b]! * f * f; t0 += g[b]! * v[b]!; t1 += g[b]! * f * v[b]!; }
    const det = s0 * s2 - s1 * s1; if (det < 1e-9) continue;
    const d = (s0 * t1 - s1 * t0) / det, c = (t0 - d * s1) / s0; if (d >= 0) continue;
    let err = 0; for (let b = 0; b < m; b++) { const f = b < a ? 0 : l ? Math.min(1, (b - a + 0.5) / l) : 1; err += g[b]! * (v[b]! - c - d * f) ** 2; }
    // A slope has to earn its place.
    if (err * (l ? 1.08 : 1) < best) { best = err * (l ? 1.08 : 1); from = a; len = l; }
  }
  const first = n - (m - from) * 7;
  if (len >= 6) return { since: t.from + at[Math.max(0, first)]!, over: len * 7 };
  let W = 0, X = 0; const cw = [0], cx = [0];
  for (let i = 0; i < n; i++) { W += w[i]!; X += w[i]! * x[i]!; cw.push(W); cx.push(X); }
  let gain = 0, where = Math.max(0, first);
  for (let i = Math.max(3, first - 14); i <= Math.min(n - 3, first + len * 7 + 14); i++) {
    const a = cw[i]!, b = W - a; if (a <= 0 || b <= 0) continue;
    const gap = cx[i]! / a - (X - cx[i]!) / b, u = gap > 0 ? gap * gap * a * b / W : 0; if (u > gain) { gain = u; where = i; }
  }
  return { since: t.from + at[where]!, over: 0 };
}
