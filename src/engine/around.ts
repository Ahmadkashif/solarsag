import { levelOf, type Track } from "./expect.ts";
import { look } from "./watch.ts";

/** Chosen on the tuning systems and on made-up towns, see docs/MEASUREMENTS.md. `drop`: how far below its own best days a neighbor must be. `share`: of the neighbors. */
export const AROUND = { drop: 0.2, share: 0.34, least: 2 };

/** Flagged, or low by its own best days. The second can't be hidden by other roofs that broke at the same time. */
export function weak(t: Track, day: number, drop = AROUND.drop): boolean {
  const s = look(t, day).state; if (s === "low" || s === "silent") return true;
  const own = t.basis === "alone" ? t : t.solo, k = day - t.from; if (!own || k < 0 || day < own.ready) return false;
  return levelOf(own, k, 30) < 1 - drop;
}
/** How many neighbors are low on that day, if they are so many that the weather read from them is too dull and the loss too small. Otherwise 0.
 *  It changes no flag and no figure. It only says that the loss may be larger. */
export function lowAround(all: Track[], t: Track, day: number, rule = AROUND): number {
  const n = t.basis === "alone" ? 0 : t.near.filter((i) => weak(all[i]!, day, rule.drop)).length;
  return n >= rule.least && n >= rule.share * t.near.length ? n : 0;
}
