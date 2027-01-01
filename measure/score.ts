/** npx-free: node measure/score.ts <dir with split.json> <tune|held> [out.json]. Held-back systems are scored once, after LIMITS and DRIFT are fixed. */
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { yearDay } from "../src/engine/days.ts";
import { neighbours, refit, trackFleet, type Track } from "../src/engine/expect.ts";
import { lost } from "../src/engine/lost.ts";
import { reason } from "../src/engine/reason.ts";
import { median } from "../src/engine/stats.ts";
import { LIMITS, look, type Limits } from "../src/engine/watch.ts";
import { FAULTS, type Fault } from "./faults.ts";
import { load } from "./load.ts";

const [dir, side, out] = process.argv.slice(2) as [string, string, string?], U = load(dir, side), to = Math.max(...U.map((u) => u.first + u.kwh.length - 1)), near = neighbours(U);
const dice = (key: string) => parseInt(createHash("sha256").update(`solarsag ${key}`).digest("hex").slice(0, 12), 16) / 2 ** 48;
const views = { all: near, two: near.map((n) => n.slice(0, 2)), none: near.map(() => [] as number[]) };
const month = (m: Float64Array, end: number) => { let s = 0, c = 0; for (let i = end - 29; i <= end; i++) if (i >= 0 && m[i]! >= 0) { s += m[i]!; c++; } return c >= 25 ? s / c : NaN; };
/** The simple rule: the last 30 days against the same 30 days a year before. */
const yearAgo = (m: Float64Array, k: number, share: number) => month(m, k) < share * month(m, k - 365);
const zeros = (m: Float64Array, k: number) => k >= 2 && [0, 1, 2].every((j) => m[k - j] === 0);

type Spot = { i: number; k: number };
/** Up to two random days per system where the record was steady before by a plain test that does not use our method, and complete after. */
function spots(T: Track[]): Spot[] {
  const list: Spot[] = [];
  U.forEach((u, i) => {
    const t = T[i]!, end = u.first + u.kwh.length - 1 - t.from, days: number[] = [];
    if (!Number.isFinite(t.ready)) return;
    const full = (a: number, b: number) => { let c = 0; for (let j = a; j < b; j++) if (t.made[j]! > 0) c++; return c / (b - a); };
    for (let k = u.first - t.from + 460; k < end - 185; k += 5) { const r = month(t.made, k) / month(t.made, k - 365); if (r > 0.85 && r < 1.15 && full(k - 90, k) >= 0.95 && full(k - 365, k) >= 0.9 && full(k, k + 180) >= 0.9) days.push(k); }
    if (days.length && !(process.env.PART && i % Number(process.env.PART))) { const a = days[Math.floor(dice(`${u.id}a`) * days.length)]!, far = days.filter((d) => Math.abs(d - a) > 365); list.push({ i, k: a }); if (far.length) list.push({ i, k: far[Math.floor(dice(`${u.id}b`) * far.length)]! }); }
  });
  return list;
}
const base = trackFleet(U, to, near), S = spots(base);
type Tally = { n: number; found: number; wait: number[]; late: number[]; right: number; either: number; loss: number[]; held: number; year: number[]; zero: number; other: number; anyway: number; yearAnyway: number[]; areas: Record<string, [number, number]> };
const blank = (): Tally => ({ n: 0, found: 0, wait: [], late: [], right: 0, either: 0, loss: [], held: 0, year: [0, 0, 0], zero: 0, other: 0, anyway: 0, yearAnyway: [0, 0, 0], areas: {} });
const WANT: Record<Fault["kind"], string[]> = { stop: ["stopped"], part: ["part"], capped: ["capped"], shade: ["shade"], dirt: ["slow"], "on and off": ["on and off"], ageing: ["slow"], "no data": [] };
const pct = (a: number, b: number) => (b ? Math.round((100 * a) / b) : 0);

export function run(near: number[][], limits: Limits = LIMITS, faults = FAULTS, shares = [0.8, 0.7, 0.6]) {
  const T = near === views.all ? base : trackFleet(U, to, near), R = new Map<string, Tally>(), alarms = { years: 0, low: 0, silent: 0, area: 0, simple: 0, simple7: 0, simple6: 0, zero: 0, systems: 0, clean: 0 };
  U.forEach((u, i) => {
    const t = T[i]!; if (!Number.isFinite(t.ready)) return;
    const end = u.first + u.kwh.length - 1; let calm: Record<string, number> = { low: 99, silent: 99, area: 99, simple: 99, simple7: 99, simple6: 99, zero: 99 }, any = false; if (t.ready + 90 > end) return;
    alarms.systems++;
    for (let d = t.ready; d <= end; d += 7) {
      alarms.years += 7 / 365.25; const s = look(t, d, limits).state, k = d - t.from;
      const hit: Record<string, boolean> = { low: s === "low", silent: s === "silent", area: s === "area", simple: yearAgo(t.made, k, 0.8), simple7: yearAgo(t.made, k, 0.7), simple6: yearAgo(t.made, k, 0.6), zero: zeros(t.made, k) };
      for (const key of Object.keys(calm)) { if (hit[key]) { if (calm[key]! >= 5) { alarms[key as "low"]++; if (key === "low") any = true; } calm[key] = 0; } else calm[key]!++; }
    }
    if (!any) alarms.clean++;
  });
  for (const f of faults) {
    const r = blank(); R.set(`${f.kind} ${f.size}`, r);
    for (const { i, k } of S) {
      const t = T[i]!, u = U[i]!; if (!Number.isFinite(t.ready) || t.from + k < t.ready) continue;
      const end = Math.min(t.made.length - 1, u.first + u.kwh.length - 1 - t.from, k + f.days); if (f.kind === "ageing" && end < k + 700) continue;
      const made = t.made.slice(); for (let j = k; j < made.length; j++) made[j] = f.apply(made[j]!, made[j]! / (t.clear[j]! * t.level), j - k, yearDay(t.from + j));
      const at0 = t.from - u.first, usual = median(Array.from({ length: 365 }, (_, q) => (u.peak?.[k - q + at0] ?? NaN) / t.clear[k - q]!).filter((v, q) => v > 0 && t.made[k - q]! > 0.7 * t.clear[k - q]! * t.level));
      const peak = u.peak?.map((p, q) => { const j = q - at0; if (p === null || j < k) return p; const v = f.peak(p, p / t.clear[j]! / usual, j - k); return Number.isNaN(v) ? null : v; });
      const x = refit({ ...t, unit: { ...u, peak } }, made); r.n++;
      let hit = -1, z = false, o = false, any = false; const y = shares.map(() => false), ya = shares.map(() => false);
      for (let j = k + 1; j <= end; j++) {
        if ((j - k) % 7 === 0) { shares.forEach((q, w) => { const was = yearAgo(t.made, j, q); if (was) ya[w] = true; else if (yearAgo(made, j, q)) y[w] = true; }); z ||= zeros(made, j) && !zeros(t.made, j); }
        if ((j - k) % 7 === 0 && (hit < 0 || !any)) { const a = look(x, t.from + j, limits), b = look(t, t.from + j, limits); if (b.state === "low") any = true; if (hit >= 0) continue; if ((a.state === "low" || a.state === "silent") && b.state !== a.state) hit = j; else if (a.state === "area" && b.state !== "area") o = true; }
      }
      y.forEach((v, w) => { if (v) r.year[w]!++; if (ya[w]) r.yearAnyway[w]!++; }); if (any) r.anyway++; const ar = (r.areas[U[i]!.area] ??= [0, 0]); ar[1]++; if (hit >= 0) ar[0]++; if (z) r.zero++; if (o) r.other++;
      if (hit < 0) continue;
      r.found++; r.wait.push(hit - k);
      // Reason, start and loss are read 60 days after it was found, or at the end.
      const at = Math.min(end, hit + 60), l = look(x, t.from + at, limits), b = l.since === null ? look(x, t.from + hit, limits) : l, since = b.since; if (since === null) continue;
      r.late.push(Math.abs(since - t.from - k)); const g = reason(x, since, t.from + at, b.over); if (WANT[f.kind].includes(g.reason)) r.right++; if (WANT[f.kind].includes(g.reason) || (g.other && WANT[f.kind].includes(g.other))) r.either++;
      let truth = 0; for (let j = k; j <= at; j++) if (made[j]! >= 0) truth += t.made[j]! - made[j]!;
      const L = lost(x, since, t.from + at); if (truth > 0) { r.loss.push(Math.abs(L.mid - truth) / truth); if (truth >= L.low && truth <= L.high) r.held++; }
    }
  }
  return { alarms, faults: R, T };
}
const show = (name: string, r: ReturnType<typeof run>) => {
  const a = r.alarms, y = (n: number) => (100 * n / a.years).toFixed(0);
  console.log(`\n== ${name}: ${a.systems} systems, ${a.years.toFixed(0)} years. New flags per 100 system years on untouched records: low ${y(a.low)}, silent ${y(a.silent)}, area ${y(a.area)}, year-ago rule under 80/70/60% ${y(a.simple)}/${y(a.simple7)}/${y(a.simple6)}, zero alert ${y(a.zero)}. Never flagged low ${pct(a.clean, a.systems)}%`);
  for (const [k, t] of r.faults) console.log(`${k.padEnd(12)} n ${String(t.n).padStart(4)}  found ${pct(t.found, t.n)}% (anyway ${pct(t.anyway, t.n)})  year-ago ${t.year.map((v) => pct(v, t.n)).join("/")}% (anyway ${t.yearAnyway.map((v) => pct(v, t.n)).join("/")})  zero ${pct(t.zero, t.n)}%  days ${median(t.wait)}  start off ${median(t.late)}  reason ${pct(t.right, t.found)}% (first two ${pct(t.either, t.found)}%)  loss off ${pct(median(t.loss), 1)}%  in range ${pct(t.held, t.loss.length)}%`);
};
if (process.argv[1]?.endsWith("score.ts")) {
  console.log(side, U.length, "systems,", S.length, "places for a fault; basis", ["many", "two", "alone"].map((b) => `${b} ${base.filter((t) => t.basis === b).length}`).join(", "));
  const all = Object.entries(views).filter(([n]) => !process.env.VIEW || process.env.VIEW === n).map(([name, n]) => { const r = run(n); show(name, r); return [name, { alarms: r.alarms, faults: Object.fromEntries(r.faults) }]; });
  if (out) writeFileSync(out, JSON.stringify(Object.fromEntries(all)));
}
