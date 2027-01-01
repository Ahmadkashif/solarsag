import { yearDay } from "./days.ts";
import type { Track } from "./expect.ts";
import { mean, median, quantile } from "./stats.ts";

export type Reason = "stopped" | "part" | "capped" | "on and off" | "shade" | "slow" | "unclear";
export type Guess = { reason: Reason; other: Reason | null; facts: { ratio: number; clearDays: number; dullDays: number; peak: number | null; steady: number; first: number; last: number } };

/** Reads the shape of a drop. It is a guess to check on site. */
export function reason(t: Track, since: number, day: number, over = 0): Guess {
  const a = since - t.from, b = day - t.from, rows: { r: number; w: number; p: number | null }[] = [], before: number[] = [], near: number[] = [], pk = t.unit.peak, off = t.from - t.unit.first;
  const peakAt = (i: number) => pk?.[i + off] ?? null, w = (i: number) => (t.basis === "alone" ? NaN : t.weather[i]!);
  // The highest power is compared with bright days at the same time of year, or with the last weeks before the drop.
  const mid = yearDay(t.from + ((a + b) >> 1)), apartBy = (i: number) => { const g = Math.abs(yearDay(t.from + i) - mid); return Math.min(g, 365 - g); };
  for (let i = Math.max(0, a - 3 * 365); i < a; i++) { const p = peakAt(i); if (!p || !(t.made[i]! > 0.75 * t.clear[i]! * t.level)) continue; if (apartBy(i) <= 40) before.push(p); if (i >= a - 60) near.push(p); }
  const usualPeak = before.length >= 12 ? median(before) : near.length >= 12 ? median(near) : null;
  for (let i = Math.max(0, a); i <= b; i++) if (t.made[i]! >= 0 && t.expected[i]! > 0) { const p = peakAt(i); rows.push({ r: Math.min(1.5, t.made[i]! / t.expected[i]!), w: w(i), p: p !== null && usualPeak ? p / usualPeak : null }); }
  const all = rows.map((x) => x.r), ratio = median(all), clear = rows.filter((x) => x.w > 0.8), dull = rows.filter((x) => x.w > 0.15 && x.w < 0.5), third = Math.max(1, Math.floor(rows.length / 3));
  const peaks = clear.map((x) => x.p).filter((x): x is number => x !== null);
  const facts = { ratio, clearDays: clear.length >= 4 ? median(clear.map((x) => x.r)) : NaN, dullDays: dull.length >= 4 ? median(dull.map((x) => x.r)) : NaN, peak: peaks.length >= 4 ? median(peaks) : null, steady: quantile(all, 0.8) - quantile(all, 0.2), first: mean(all.slice(0, third)), last: mean(all.slice(-third)) };
  const say = (reason: Reason, other: Reason | null = null): Guess => ({ reason, other, facts });
  if (all.length < 5) return say("unclear");
  if (ratio < 0.03) return say("stopped");
  const good = all.filter((x) => x > 0.85).length / all.length, bad = all.filter((x) => x < 0.35).length / all.length;
  if (good > 0.2 && bad > 0.2) return say("on and off", "part");
  if (facts.clearDays < facts.dullDays - 0.12) return say(facts.peak !== null && facts.peak < 0.85 ? "capped" : "shade", "part");
  // Without neighbours nobody can tell a dull day from a shaded one, so only these two are offered.
  if (t.basis === "alone") return over >= 42 ? say("slow", "part") : say("part", "shade");
  if (over >= 42) return say("slow", "shade");
  if (facts.peak !== null && Math.abs(facts.peak - ratio) < 0.12) return say("part", ratio > 0.85 ? "slow" : null);
  if (facts.peak !== null && facts.peak > ratio + 0.12) return say("shade", "part");
  return say(ratio < 0.8 ? "part" : "unclear", "slow");
}
