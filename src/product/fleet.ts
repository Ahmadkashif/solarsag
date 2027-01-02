import { iso, num } from "../engine/days.ts";
import { type Basis, levelOf, type Track, trackFleet, type Unit } from "../engine/expect.ts";
import { lowAround } from "../engine/around.ts";
import { type Lost, lost } from "../engine/lost.ts";
import { type Odd, oddParts } from "../engine/parts.ts";
import { type Guess, reason, type Reason } from "../engine/reason.ts";
import { SIZE, type Sized, sized, type Uneven, unevenParts } from "../engine/size.ts";
import { limitOn, look, type Look, type State } from "../engine/watch.ts";
import { db } from "../server/db.ts";
import { dayOf, today } from "../server/zone.ts";
import { firmOf, type JobRow, jobs, type SiteRow, sites, type Where } from "./records.ts";

export type Series = { first: number; kwh: (number | null)[]; peak: (number | null)[]; /** Last day with a row, even an empty one. */ last: number };
type Saved = { site_id: string; part: string; month: string; last: string; kwh: string; peak: string | null };
/** Years of record that are read. Normal output comes from up to three past years. */
const YEARS = 4.25;

/** All readings of a workspace. Where uploads overlap, the later one counts, but an empty row never hides a figure. */
function readings(id: string): Map<string, Map<string, Series>> {
  const top = (db().prepare("select max(last) l from output where workspace_id = ?").get(id) as { l: string | null }).l, out = new Map<string, Map<string, Series>>(); if (!top) return out;
  const from = iso(num(top) - Math.round(YEARS * 365)).slice(0, 7);
  const rows = db().prepare("select o.site_id, o.part, o.month, o.last, o.kwh, o.peak from output o join upload u on u.id = o.upload_id where o.workspace_id = ? and o.month >= ? order by u.created_at, u.rowid, o.rowid").all(id, from) as Saved[];
  const bounds = new Map<string, [number, number]>(); for (const r of rows) { const k = `${r.site_id}|${r.part}`, a = num(`${r.month}-01`), b = bounds.get(k); bounds.set(k, b ? [Math.min(b[0], a), Math.max(b[1], num(r.last))] : [a, num(r.last)]); }
  for (const r of rows) {
    const [a, b] = bounds.get(`${r.site_id}|${r.part}`)!, parts = out.get(r.site_id) ?? new Map<string, Series>(); out.set(r.site_id, parts);
    let s = parts.get(r.part); if (!s) parts.set(r.part, (s = { first: a, last: b, kwh: Array(b - a + 1).fill(null), peak: Array(b - a + 1).fill(null) }));
    const at = num(`${r.month}-01`) - a, peak = r.peak ? (JSON.parse(r.peak) as (number | null)[]) : null;
    (JSON.parse(r.kwh) as (number | null)[]).forEach((x, i) => { if (x !== null && at + i < s!.kwh.length) { s!.kwh[at + i] = x; s!.peak[at + i] = peak?.[i] ?? null; } });
  }
  return out;
}
/** The whole system. If only its inverters or strings were given, their sum on days when all of them have a figure. */
export function wholeOf(parts: Map<string, Series>): Series | null {
  const own = parts.get(""); if (own) return own;
  const all = [...parts.values()]; if (!all.length) return null;
  const first = Math.max(...all.map((p) => p.first)), last = Math.max(...all.map((p) => p.last)); if (last < first) return null;
  return { first, last, peak: Array(last - first + 1).fill(null), kwh: Array.from({ length: last - first + 1 }, (_, i) => { let s = 0; for (const p of all) { const v = p.kwh[first + i - p.first]; if (v === null || v === undefined) return null; s += v; } return s; }) };
}

/** "weak": normal against its own past, but far below what its size should give. */
export type Standing = State | "weak" | "old" | "empty";
/** Figures older than this say nothing about today. A month between uploads is ordinary. */
export const OLD = 35;
/** Where a system belongs on the list. */
export type Group = "decide" | "ask" | "planned" | "area" | "checking" | "explained" | "nodata" | "learning" | "fine";
export type Back = { level: number; days: number; ok: boolean | null };
export type Stand = {
  site: SiteRow; state: Standing; group: Group; end: number; basis: Basis; near: string[]; /** Neighbors that are low too, if many are: the loss may be larger than shown. */ lowNear: number; level: number; limit: number; since: number | null; over: number;
  lost: Lost | null; /** Of the last 30 days. */ month: Lost | null; rate: number; guess: Guess | null; reason: Reason | "inverter" | "no output" | "size" | null; /** Parts that lost share, and parts far below their twins. */ odd: (Odd & { twin?: boolean })[]; /** Parts a good deal below their twins. Worth one question. */ uneven: Uneven[]; size: Sized | null; /** Its last figures are older than five weeks. */ stale: boolean; parts: string[];
  /** Silent days: "zero" when the export has rows that say 0, "blank" when it has no figures. */ quiet: "zero" | "blank" | null;
  /** Today where this firm works. */ today: string;
  job: JobRow | null; back: Back | null; /** 26 weeks of made against normal; null when unknown. */ weeks: (number | null)[]; ready: string | null; grown: string[];
};
export type Fleet = { end: number | null; stands: Stand[]; tracks: Map<string, Track>; parts: Map<string, Map<string, Series>>; version: string };

const kept = new Map<string, { version: string; tracks: Map<string, Track>; parts: Map<string, Map<string, Series>>; end: number | null }>();
/** Changes whenever a system or an upload is added, changed or deleted. */
const versionOf = (id: string) => JSON.stringify(db().prepare("select (select count(*) || max(updated_at) from site where workspace_id = @id) a, (select count(*) || max(created_at) from upload where workspace_id = @id) b, (select count(*) || max(rowid) from output where workspace_id = @id) c").get({ id }));

function compute(ws: Pick<Where, "id" | "data">, list: SiteRow[]) {
  const version = versionOf(ws.id), old = kept.get(ws.id); if (old?.version === version) { kept.delete(ws.id); kept.set(ws.id, old); return old; }
  const parts = readings(ws.id), units: Unit[] = [], ends: number[] = [];
  for (const s of list) { const w = wholeOf(parts.get(s.id) ?? new Map()); if (!w || !w.kwh.some((x) => x !== null && x > 0)) continue; units.push({ id: s.id, lat: s.lat, lon: s.lon, elevation: s.elevation, kw: s.kw, tilt: s.tilt, azimuth: s.azimuth, first: w.first, kwh: w.kwh, peak: w.peak }); ends.push(w.last); }
  const end = ends.length ? Math.max(...ends) : null, tracks = new Map<string, Track>(); if (end !== null) trackFleet(units, end).forEach((t) => tracks.set(t.unit.id, t));
  const made = { version, tracks, parts, end }; kept.set(ws.id, made); while (kept.size > 4) kept.delete(kept.keys().next().value!);
  return made;
}

const tail = (t: Track, k: number) => { let n = 0; while (k - n >= 0 && !(t.made[k - n]! > 0.02 * t.clear[k - n]!)) n++; return n; };

/** The engine's answer, plus the case it can't see: the neighbors went quiet too. */
function standOf(t: Track, end: number): Look {
  const l = look(t, end); if (l.state === "silent" || l.state === "area") return l;
  const k = end - t.from, n = tail(t, k); if (n < 3) return l;
  // A new system can stop too, long before its first year is over.
  if (l.state === "learning") { let sunny = 0; for (let i = k - n + 1; i <= k; i++) if (t.weather[i]! > 0.2) sunny++; return t.basis === "alone" ? (n >= 5 ? { ...l, state: "silent", since: end - n + 1, level: 0 } : l) : sunny >= 3 ? { ...l, state: "silent", since: end - n + 1, level: 0 } : l; }
  let unknown = 0; for (let i = k - n + 1; i <= k; i++) if (!(t.weather[i]! >= 0)) unknown++;
  if (t.basis === "alone" || unknown < Math.min(n, 3)) return l;
  return { ...l, state: "area", since: end - n + 1, level: NaN };
}

export function fleet(ws: Pick<Where, "id" | "data">): Fleet {
  const list = sites(ws), firm = firmOf(ws), { tracks, parts, end: top, version } = compute(ws, list), all = jobs(ws), stands: Stand[] = [], now = today(ws), names = new Map(list.map((s) => [s.id, s.name])), every = [...tracks.values()], order = every.map((t) => t.unit.id);
  for (const site of list) {
    const own = parts.get(site.id) ?? new Map<string, Series>(), t = tracks.get(site.id), mine = all.filter((j) => j.site_id === site.id), rate = site.rate ?? firm.rate, named = [...own.keys()].filter(Boolean).sort();
    const none = { site, today: now, basis: "alone" as Basis, near: [], lowNear: 0, level: NaN, limit: NaN, since: null, over: 0, lost: null, month: null, rate, guess: null, reason: null, odd: [], uneven: [], size: null, stale: false, parts: named, quiet: null, back: null, weeks: [], ready: null, grown: [] };
    const open = mine.find((j) => j.state === "visit" || j.state === "waiting") ?? null;
    if (!t || top === null) { stands.push({ ...none, state: "empty", group: open ? "planned" : "nodata", end: 0, job: open }); continue; }
    const end = Math.min(top, wholeOf(own)!.last), k = end - t.from, own0 = standOf(t, end), stale = num(now) - end > OLD, late = stale || top - end > 14, size = sized(t, end);
    const weak = size.tier === "flag" && ["fine", "learning", "unsure"].includes(own0.state), l: Look = weak ? { ...own0, level: size.level, since: size.since } : own0;
    // What was low when the figures stopped is still open. What was fine then is not known to be fine now.
    const state: Standing = weak ? "weak" : late && !(stale && ["low", "silent"].includes(l.state)) ? "old" : l.state, x = weak ? size.track : t, drift = weak ? SIZE.drift : undefined;
    const down = state === "low" || state === "silent" || state === "weak", since = down ? l.since : l.state === "area" ? l.since : null;
    const lose = down && since !== null ? lost(x, since, end, drift) : null, month = down && since !== null ? lost(x, Math.max(since, end - 29), end, drift) : null;
    const { odd, uneven } = named.length > 1 ? oddOf(own, end) : { odd: [], uneven: [] }, guess = since !== null && (state === "low" || (weak && !size.born)) ? reason(x, since, end, l.over) : null;
    // A small gap between parts is explained when the whole roof gives what its size should.
    const ask = !down && !odd.length && (size.tier === "ask" || (uneven.length > 0 && !(size.by === "neighbors" && size.level >= 0.92)));
    const quiet = state === "silent" ? (Array.from({ length: 3 }, (_, i) => t.made[k - i]!).some((x) => x >= 0) ? "zero" as const : "blank" as const) : null;
    const weeks = Array.from({ length: 26 }, (_, i) => { const at = k - (25 - i) * 7; const v = at < 7 ? NaN : levelOf(x, at, 7); return Number.isFinite(v) && t.from + at >= x.ready - 30 ? Math.min(1.4, v) : null; });
    let job: JobRow | null = open, back: Back | null = null;
    if (!job) {
      const last = mine[0] ?? null;
      if (last?.state === "explained" && (down || odd.length || ask)) {
        const seen = JSON.parse(last.seen) as { level?: number; day?: string; size?: number | null; state?: string }, said = num(seen.day ?? dayOf(ws, last.created_at));
        // It stays explained until it falls clearly further, or a new drop begins later.
        if ((since === null || since <= said + 3) && !(state === "low" && typeof seen.level === "number" && l.level < seen.level - 0.12) && !(weak && l.level < Math.min(seen.size ?? 1, seen.level ?? 1) - 0.12) && !(state === "low" && seen.state === "weak") && !(state === "silent" && seen.level !== 0)) job = last;
      } else if (last?.state === "done" && last.fixed_on) {
        const fixed = num(last.fixed_on), n = end - fixed, fresh = since !== null && since > fixed + 3;
        if (!fresh && n <= 90) {
          const was = (JSON.parse(last.seen) as { state?: string }).state === "weak", y = was ? size.track : t, need = y.basis === "alone" ? 30 : 7, level = n >= need ? levelOf(y, k, Math.min(21, n), fixed - t.from) : NaN;
          back = { level, days: Math.max(0, n), ok: Number.isNaN(level) ? null : level >= (was ? SIZE.ask[y.basis] : 1 - limitOn(t, k) * 0.7) }; job = last;
        }
      }
    }
    const group: Group = open ? "planned" : job?.state === "explained" ? "explained" : back && back.ok !== false ? (down || back.ok === null ? "checking" : "fine") : state === "area" && !stale ? "area" : down || odd.length || back?.ok === false ? "decide" : state === "old" ? "nodata" : ask && !late ? "ask" : state === "learning" || state === "unsure" ? "learning" : "fine";
    stands.push({ ...none, state, group, end, basis: x.basis, near: t.near.map((i) => names.get(order[i]!) ?? "").filter(Boolean), lowNear: lose?.days ? lowAround(every, t, end) : 0, level: state === "silent" ? 0 : l.level, limit: l.limit, since, over: l.over, lost: lose, month, guess, odd, uneven: ask ? uneven : [], size, stale, quiet, job, back, weeks,
      reason: state === "silent" ? "no output" : odd.length ? "inverter" : weak && size.born ? "size" : guess?.reason ?? null, ready: Number.isFinite(t.ready) ? iso(t.ready) : null, grown: t.starts.slice(1).map(iso) });
  }
  return { end: top, stands, tracks, parts, version };
}

const TWINS_FROM = 14;
function oddOf(own: Map<string, Series>, end: number): { odd: Stand["odd"]; uneven: Uneven[] } {
  const list = [...own].filter(([p]) => p), first = Math.min(...list.map(([, s]) => s.first)), n = end - first + 1; if (n < TWINS_FROM) return { odd: [], uneven: [] };
  const parts = list.map(([name, s]) => ({ name, kwh: Array.from({ length: n }, (_, i) => s.kwh[first + i - s.first] ?? null) })), low = unevenParts(parts, n - 1), never = new Set(low.filter((u) => u.dead).map((u) => u.name));
  // A part that never worked can't be measured against its own past, and must not hide the others.
  const fell = n < 60 ? [] : (oddParts(parts, n - 1).length ? oddParts(parts, n - 1) : oddParts(parts.filter((p) => !never.has(p.name)), n - 1)), named = new Set(fell.map((o) => o.name)), day = <T extends { since: number }>(o: T) => ({ ...o, since: first + o.since });
  return { odd: [...fell, ...low.filter((u) => u.tier === "flag" && !named.has(u.name)).map(({ name, ratio, since, dead }) => ({ name, ratio, since, dead, twin: true }))].map(day), uneven: low.filter((u) => u.tier === "ask" && !named.has(u.name)).map(day) };
}
export const dollars = (l: { low: number; high: number }, rate: number) => ({ low: l.low * rate / 1000, high: l.high * rate / 1000 });

/** One system over time, for the drawing and the table. For a system without neighbors both lines are its good days. */
export function story(t: Track, end: number, weeks = 60): { day: string; made: number | null; normal: number | null }[] {
  const k = end - t.from, out: { day: string; made: number | null; normal: number | null }[] = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const z = k - w * 7; if (z < 6) continue; let a = 0, b = 0, n = 0;
    for (let i = z - 6; i <= z; i++) { const y = t.basis === "alone" ? t.best![i]! * t.clear[i]! : t.made[i]!, e = t.expected[i]!; if (y >= 0 && e >= 0) { a += y; b += e; n++; } }
    out.push({ day: iso(t.from + z), made: n >= 3 ? a / n : null, normal: n >= 3 ? b / n : null });
  }
  return out;
}

/** What a job or a claim keeps of the moment it was made. */
export const seenOf = (s: Stand) => ({ day: iso(s.end), state: s.state, level: Number.isFinite(s.level) ? Math.round(s.level * 1000) / 1000 : null, basis: s.basis, near: s.near.length, lost: s.lost && { low: s.lost.low, high: s.lost.high, days: s.lost.days, made: s.lost.made, normal: s.lost.normal }, reason: s.reason, size: s.size && s.size.tier !== "none" ? Math.round(s.size.level * 1000) / 1000 : null, by: s.size?.by ?? null, other: s.guess?.other ?? null, odd: s.odd.map((o) => ({ name: o.name, ratio: o.ratio, since: iso(o.since), dead: o.dead, twin: o.twin })) });
export type Seen = ReturnType<typeof seenOf>;
/** Measured facts only. No guess at a cause goes in here. */
export function claimFacts(s: Stand, tracks: Fleet["tracks"], firm: string, job: JobRow | null = null) {
  const seen0 = job ? (JSON.parse(job.seen) as Seen) : null, bySize = job ? seen0?.state === "weak" : s.state === "weak", t = bySize && s.size ? s.size.track : tracks.get(s.site.id)!;
  // After a repair the claim speaks of the time before it.
  const from = job?.since ? num(job.since) : s.since, to = job?.fixed_on ? Math.min(s.end, num(job.fixed_on) - 1) : s.end, l = from !== null && to >= from ? lost(t, from, to, bySize ? SIZE.drift : undefined) : null, seen = job ? (JSON.parse(job.seen) as Seen) : null;
  return {
    firm, name: s.site.name, place: s.site.place, zip: s.site.zip, kw: s.site.kw, equipment: s.site.equipment, installed: s.site.installed, day: iso(to), repaired: job?.fixed_on ?? null, bySize, basis: t.basis, near: s.near.length, lowNear: l?.days ? lowAround([...tracks.values()], t, to) : 0,
    since: from === null ? null : iso(from), lost: l && { low: l.low, high: l.high, days: l.days, made: l.made, normal: l.normal }, blankDays: from === null ? 0 : Math.max(0, to - from + 1 - (l?.days ?? 0)),
    odd: s.odd.length ? s.odd.map((o) => ({ name: o.name, ratio: o.ratio, since: iso(o.since), dead: o.dead, twin: o.twin })) : seen?.odd ?? [],
    months: monthsOf(t, s.end),
  };
}
export type ClaimFacts = ReturnType<typeof claimFacts>;
/** The last 14 months as they were metered. */
export function monthsOf(t: Track, end: number, count = 14) {
  const out = new Map<string, { month: string; made: number; days: number; blank: number }>();
  for (let i = end - t.from; i >= 0; i--) { const m = iso(t.from + i).slice(0, 7); let r = out.get(m); if (!r) { if (out.size === count) break; out.set(m, (r = { month: m, made: 0, days: 0, blank: 0 })); } if (t.made[i]! >= 0) { r.made += t.made[i]!; r.days++; } else r.blank++; }
  return [...out.values()].reverse();
}
