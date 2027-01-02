import { levelOf, RULES, type Track } from "./expect.ts";
import type { Part } from "./parts.ts";
import { median, quantile } from "./stats.ts";

/** A roof that was weak from its first day looks normal against its own past. So it is also held against what its size should give:
 *  the output per kW of its neighbors, or a cloudless day by design. The limits were chosen on the tuning systems, see docs/MEASUREMENTS.md.
 *  `flag`: below this it needs a decision. `ask`: below this a person is asked once. `days`: both stretches must be low. */
export const SIZE = { flag: { many: 0.65, two: 0.55, alone: 0.55 }, ask: { many: 0.85, two: 0.75, alone: 0.75 }, design: 0.76, days: [240, 30] as const, /** While its first year is not over. */ young: [120, 30] as const, least: 45, drift: { many: 0.15, two: 0.25, alone: 0.17 } };

export type Sized = {
  /** "flag" and "ask" are lower than the size says. "ok" is not. "none": too little record to say. */
  tier: "flag" | "ask" | "ok" | "none"; level: number;
  /** "neighbors": output for each kW against theirs. "design": only its own best days against a cloudless day. */
  by: "neighbors" | "design"; since: number; /** True when it was low from its first figures. */ born: boolean;
  /** The same roof with the output that its size should give as normal. */ track: Track;
};

/** The same system, with normal output taken from its size. */
function bySize(t: Track, by: Sized["by"]): Track {
  const base = by === "design" && t.basis !== "alone" ? t.solo : t; if (!base) return t;
  const n = t.made.length, e = new Float64Array(n).fill(NaN), at = Math.max(0, t.made.findIndex((y) => y >= 0));
  for (let k = at; k < n; k++) e[k] = t.clear[k]! * (by === "design" ? SIZE.design : t.peers[k]!) * (1 - (by === "design" ? RULES.ageing : 0)) ** ((k - at) / 365);
  return { ...base, solo: undefined, basis: by === "design" ? "alone" : t.basis, expected: e, starts: [t.from + at], relearn: [], ready: t.from + at, level: by === "design" ? SIZE.design : 1 };
}
/** Where the level fell for good, if it was near normal before. Otherwise the first day of the record. */
function fell(x: Track, k: number): { since: number; born: boolean } {
  const r: number[] = [], w: number[] = [], at: number[] = [];
  for (let i = 0; i <= k; i++) { const e = x.expected[i]!, y = x.basis === "alone" ? x.best![i]! * x.clear[i]! : x.made[i]!; if (y >= 0 && e > 0) { r.push(Math.min(2, y / e)); w.push(Math.min(1, e / x.clear[i]!) ** 2); at.push(i); } }
  const first = { since: x.from + (at[0] ?? 0), born: true }, n = r.length; if (n < 60) return first;
  let W = 0, X = 0; const cw = [0], cx = [0]; for (let i = 0; i < n; i++) { W += w[i]!; X += w[i]! * r[i]!; cw.push(W); cx.push(X); }
  let gain = 0, where = 0; for (let i = 20; i <= n - 10; i++) { const a = cw[i]!, b = W - a, gap = cx[i]! / a - (X - cx[i]!) / b, u = gap > 0 ? gap * gap * a * b : 0; if (u > gain) { gain = u; where = i; } }
  if (!where) return first;
  const before = cx[where]! / cw[where]!, after = (X - cx[where]!) / (W - cw[where]!);
  return before >= 0.8 && after < before * 0.8 ? { since: x.from + at[where]!, born: false } : first;
}
function rate(t: Track, by: Sized["by"], day: number): Sized {
  const x = bySize(t, by), k = day - t.from, none: Sized = { tier: "none", level: NaN, by, since: day, born: true, track: x };
  if (k < 0 || (by === "design" && !x.best)) return none;
  let n = 0; for (let i = 0; i <= k; i++) if (x.made[i]! > 0 && x.expected[i]! > 0) n++; if (n < SIZE.least) return none;
  const best = (a: number) => { const r: number[] = []; for (let i = Math.max(0, k - a + 1); i <= k; i++) if (x.made[i]! > 0.02 * x.clear[i]! && x.expected[i]! > 0) r.push(x.made[i]! / x.expected[i]!); return r.length >= 12 ? quantile(r, 0.85) : NaN; };
  const [long, short] = (day < t.ready ? SIZE.young : SIZE.days).map((d) => (by === "design" ? best(d) : levelOf(x, k, d))) as [number, number];
  if (!(long >= 0) || !(short >= 0)) return none;
  const top = Math.max(long, short), kind = by === "design" ? "alone" : t.basis, tier = top < SIZE.flag[kind] ? "flag" : top < SIZE.ask[kind] ? "ask" : "ok";
  return { tier, level: long, by, track: x, ...(tier === "ok" ? { since: day, born: true } : fell(x, k)) };
}
const RANK = { flag: 3, ask: 2, ok: 1, none: 0 };
/** What a roof makes for its size. With neighbors they decide. Its own best days are looked at too, because neighbors can be weak together. */
export function sized(t: Track, day: number): Sized {
  const own = rate(t, "design", day); if (t.basis === "alone") return own;
  const near = rate(t, "neighbors", day); if (near.tier === "none") return own;
  // A bright-day shortfall that all neighbors share is asked about only when it is large.
  return own.tier === "flag" && RANK[near.tier] < RANK.flag ? { ...own, tier: near.tier === "ask" ? "ask" : "flag" } : near;
}

/** One inverter or string against its twins, as they are now. It needs no earlier, better time. The sizes of the parts are not known, so a small gap is only worth a question. */
export type Uneven = { name: string; /** Output against the middle one of the others. */ ratio: number; since: number; dead: boolean; tier: "flag" | "ask" };
export const TWIN = { days: 30, least: 10, dead: 0.03, flag: 0.5, ask: 0.8 };
export function unevenParts(parts: Part[], k: number): Uneven[] {
  if (parts.length < 2) return [];
  const ratio = (i: number, a: number, b: number) => { let x = 0, y = 0, n = 0; for (let d = Math.max(0, a); d <= b; d++) { const mine = parts[i]!.kwh[d], rest = parts.flatMap((p, j) => (j === i || p.kwh[d] === null || p.kwh[d] === undefined ? [] : [p.kwh[d]!])), m = rest.length ? (rest.length > 2 ? median(rest) : Math.max(...rest)) : 0; if (mine === null || mine === undefined || !(m > 0)) continue; x += mine; y += m; n++; } return { r: y > 0 ? x / y : NaN, n }; };
  return parts.flatMap((p, i) => {
    const now = ratio(i, k - TWIN.days + 1, k); if (now.n < TWIN.least || !(now.r < TWIN.ask)) return [];
    let since = 0; for (let e = k; e >= 6; e--) { const q = ratio(i, e - 6, e); if (q.n >= 4 && q.r >= Math.min(0.9, now.r + 0.2)) { since = Math.min(k, e + 1); break; } }
    // Days without any figure before the part's record began don't count as weak days.
    while (since < k && (p.kwh[since] === null || p.kwh[since] === undefined)) since++;
    // A part that stopped a few days ago still looks half alive over a month. What it gives since then is what counts.
    const late = ratio(i, since, k), r = late.n >= 5 && late.r < TWIN.dead ? late.r : now.r;
    return [{ name: p.name, ratio: r, since, dead: r < TWIN.dead, tier: r < TWIN.flag ? "flag" as const : "ask" as const }];
  });
}
