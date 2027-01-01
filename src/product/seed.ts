import { randomUUID } from "node:crypto";
import { iso, num } from "../engine/days.ts";
import { clearDay } from "../engine/sun.ts";
import { record as write } from "../server/audit.ts";
import type { Scoped } from "../server/scoped.ts";
import { today } from "../server/zone.ts";
import { claimFacts, fleet, seenOf, type Stand } from "./fleet.ts";
import { addClaim, addJob, changeClaim, changeJob, headingKey, putDays, saveFirm, type SiteRow, type Where } from "./records.ts";

/** The same made-up numbers every time. */
function dice(seed: number) { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
type Bend = (y: number, back: number, bright: number) => number | null;
type Made = { name: string; place: string; kw: number; tilt: number | null; azimuth: number | null; gear: string; years: number; bend?: Bend; parts?: { names: string[]; bend: Bend[] }; note?: string };
const same: Bend = (y) => y, from = (days: number, f: Bend): Bend => (y, back, w) => (back < days ? f(y, back, w) : y);
const less = (p: number): Bend => (y) => y * (1 - p), slope = (p: number, days: number): Bend => (y, back) => y * (1 - p * Math.min(1, (days - back) / days));
const A = "Marlow Valley", B = "Fenwick Ridge", C = "Dry Creek", D = "Osprey Point";
const CENTRE: Record<string, [number, number]> = { [A]: [38.62, -100.9], [B]: [39.71, -100.35], [C]: [37.42, -101.95], [D]: [36.2, -98.4] };
/** Every name, place and figure here is made up. The places are points on open plains, not towns. */
const HOMES: Made[] = [
  { name: "Abernathy house", place: A, kw: 7.6, tilt: 22, azimuth: 180, gear: "String inverter, 7.6 kW", years: 3.2 },
  { name: "Okafor house", place: A, kw: 8.4, tilt: 27, azimuth: 195, gear: "Two string inverters", years: 3.2, parts: { names: ["Inverter 1", "Inverter 2"], bend: [same, from(47, () => 0)] } },
  { name: "Delacroix house", place: A, kw: 6, tilt: 18, azimuth: 170, gear: "Microinverters", years: 3.1, bend: from(74, less(0.36)) },
  { name: "Nakamura house", place: A, kw: 9.2, tilt: 30, azimuth: 180, gear: "String inverter, 7.6 kW", years: 3.2, bend: from(63, (y, _b, w) => y * Math.min(1, 0.5 / Math.max(w, 0.05))) },
  { name: "Petrossian house", place: A, kw: 5.2, tilt: 25, azimuth: 225, gear: "Microinverters", years: 3.2, bend: from(160, (y, b, w) => y * (1 - 0.42 * Math.min(1, (160 - b) / 60) * Math.min(1, Math.max(0, (w - 0.2) / 0.6)))) },
  { name: "Quintero house", place: A, kw: 10.4, tilt: 20, azimuth: 160, gear: "String inverter, 10 kW", years: 3.2, bend: from(210, slope(0.31, 170)) },
  { name: "Halvorsen house", place: A, kw: 6.8, tilt: 34, azimuth: 180, gear: "String inverter, 6 kW", years: 3.2, bend: from(11, () => 0) },
  { name: "Tran house", place: A, kw: 7.2, tilt: 22, azimuth: 200, gear: "String inverter, 7.6 kW", years: 3.2, bend: from(9, () => null) },
  { name: "Whitlock house", place: A, kw: 5.8, tilt: 15, azimuth: 180, gear: "Microinverters", years: 3.2, bend: from(130, less(0.35)), note: "New dormer on the south side." },
  { name: "Castellanos house", place: A, kw: 8, tilt: 26, azimuth: 185, gear: "String inverter, 7.6 kW", years: 3.2, bend: (y, b) => (b < 118 && b >= 34 ? y * 0.52 : y) },
  { name: "Ferreira house", place: A, kw: 6.4, tilt: 24, azimuth: 175, gear: "String inverter, 6 kW", years: 3.2, bend: from(92, less(0.36)) },
  { name: "Lindqvist house", place: A, kw: 7.8, tilt: 28, azimuth: 190, gear: "Microinverters", years: 3.2, bend: (y, b) => (b > 400 ? y * 0.6 : y), note: "Eight panels added last year." },
  { name: "Mbeki house", place: A, kw: 9.6, tilt: 21, azimuth: 180, gear: "String inverter, 10 kW", years: 0.35 },
  { name: "Osei house", place: A, kw: 7, tilt: 23, azimuth: 165, gear: "String inverter, 6 kW", years: 3.2, bend: from(55, (y, b) => (Math.floor(b / 3) % 5 < 2 ? y * 0.12 : y)) },
  ...["Pemberton", "Ruiz", "Sandoval", "Takahashi", "Underhill", "Vance", "Yilmaz", "Zielinski"].map((n, i): Made => ({ name: `${n} house`, place: A, kw: [5.6, 6.2, 7.4, 8.8, 6.6, 9, 5.4, 7.2][i]!, tilt: [18, 22, 26, 30, 20, 24, 28, 33][i]!, azimuth: [180, 170, 205, 180, 150, 190, 220, 180][i]!, gear: i % 2 ? "Microinverters" : "String inverter, 6 kW", years: 3.2 })),
  ...["Bramwell", "Corrigan", "Eastlake", "Gustafson"].map((n, i): Made => ({ name: `${n} house`, place: B, kw: [6.6, 7.4, 5.8, 8.2][i]!, tilt: [22, 28, 19, 25][i]!, azimuth: [180, 195, 165, 180][i]!, gear: "String inverter, 6 kW", years: 3.1, bend: from(6, () => 0) })),
  { name: "Ibarra house", place: C, kw: 7.4, tilt: 24, azimuth: 180, gear: "Microinverters", years: 3.2, bend: from(101, less(0.33)) },
  { name: "Jankowski house", place: C, kw: 6, tilt: 27, azimuth: 190, gear: "Microinverters", years: 3.2 },
  { name: "Kowalczyk house", place: D, kw: 8.6, tilt: null, azimuth: null, gear: "String inverter, 7.6 kW", years: 3.2, bend: from(88, less(0.38)) },
];

/** Fills a sample workspace. Used by "try it with sample data" and by `npm run seed`. */
export function seedSample({ id, data }: { id: string; data: Scoped }) {
  const ws: Where = { id, data, userId: null, userName: "Dana Marsh" }, last = num(today(ws)) - 1, roll = dice(2027), said = (action: string, subject: string) => write({ workspaceId: id, userId: null, userName: ws.userName }, action, subject);
  const gauss = () => Math.sqrt(-2 * Math.log(1 - roll())) * Math.cos(2 * Math.PI * roll());
  saveFirm(ws, { name: "Three Ladders Solar", rate: 172 });
  const span = Math.round(3.3 * 365), sky: Record<string, number[]> = {};
  for (const p of [A, B, C, D]) { let x = 0; sky[p] = Array.from({ length: span }, () => { x = 0.45 * x + 0.9 * gauss(); const u = 1 / (1 + Math.exp(-1.7 * x - 1.6)); return Math.max(0.07, Math.min(1, u * 1.06)); }); }
  // Two files: the history as it was brought in first, and this month's.
  const cut = last - 30, stamp = (d: number) => `${iso(d)}T15:04:00.000Z`, up = (name: string, a: number, b: number, at: number) => data.insert<{ id: string }>("upload", { id: randomUUID(), file_name: name, from_day: iso(a), to_day: iso(b), counts: { systems: 0, days: 0, blank: 0, left: 0, labels: [] }, added_by: ws.userName, created_at: stamp(at) }).id;
  const past = up("Monitoring export, all systems, to last month.csv", last - span + 1, cut, cut + 1), now = up("Monitoring export, last 30 days.csv", cut + 1, last, last), made = new Map<string, SiteRow>(), begin = [last, last], had = [past, now].map(() => ({ systems: 0, days: 0, blank: 0, left: 0, labels: [] as string[] }));
  for (const h of HOMES) {
    const [lat, lon] = CENTRE[h.place]!, days = Math.min(span, Math.round(h.years * 365)), roof = { lat, tilt: h.tilt ?? 20, azimuth: h.azimuth ?? 180 }, year = Array.from({ length: 366 }, (_, i) => clearDay(roof, num("2023-01-01") + i)), first = num(iso(last - days + 1));
    const site = data.insert<SiteRow>("site", { name: h.name, place: `${h.place} (made up)`, lat: Math.round((lat + (roll() - 0.5) * 0.16) * 100) / 100, lon: Math.round((lon + (roll() - 0.5) * 0.2) * 100) / 100, kw: h.kw, tilt: h.tilt, azimuth: h.azimuth, installed: iso(last - Math.round(Math.max(h.years, 0.35) * 365 + (h.years > 1 ? 900 * roll() : 4))), equipment: h.gear, note: h.note ?? "" }); made.set(h.name, site);
    const level = 0.72 + 0.1 * roll(), names = h.parts?.names ?? [""], store = names.map(() => [new Map(), new Map()] as Map<number, { kwh: number | null; peak: number | null }>[]);
    for (let x = first; x <= last; x++) {
      const back = last - x, w = sky[h.place]![span - 1 - back]!, clear = h.kw * year[Math.round((x - num(`${iso(x).slice(0, 4)}-01-01`)))]! * level, sun = Math.min(1.05, w * (1 + 0.045 * gauss()));
      names.forEach((_, i) => {
        const y = (h.parts ? h.parts.bend[i]! : h.bend ?? same)(clear * sun / names.length, back, w), v = y === null ? null : Math.max(0, Math.round(y * 10) / 10);
        const usual = h.kw * 0.8 * (0.35 + 0.65 * w), ratio = y === null ? 0 : y / Math.max(0.01, clear * sun / names.length);
        const shade = h.name === "Petrossian house"; store[i]![x > cut ? 1 : 0]!.set(x, { kwh: v, peak: h.parts || y === null ? null : Math.round(usual * (shade ? 1 : ratio) * 100) / 100 });
      });
    }
    names.forEach((n, i) => { putDays(ws, past, site.id, n, store[i]![0]!); putDays(ws, now, site.id, n, store[i]![1]!); data.insert("heading", { plain: headingKey(h.name, n), site_id: site.id, part: n }); });
    had.forEach((c, k) => { const all = store.flatMap((s) => [...s[k]!.values()]); if (all.length) c.systems++; for (const d of all) if (d.kwh === null) c.blank++; else c.days++; for (const x of store[0]![k]!.keys()) begin[k] = Math.min(begin[k]!, x); });
  }
  [past, now].forEach((u, k) => data.update("upload", u, { counts: had[k], from_day: iso(begin[k]!) }));
  said("firm.set up", "Three Ladders Solar"); said("systems.added", `${HOMES.length} systems`); said("upload.added", "Monitoring export, last 30 days.csv");
  const f = fleet(ws), of = (n: string) => f.stands.find((s) => s.site.name === n)!, since = (s: Stand, fallback = 0) => iso(s.since ?? last - fallback);
  const planned = of("Delacroix house"), j1 = addJob(ws, { site: planned.site.id, state: "visit", why: "", visit_on: iso(last + 4), visitor: "Ray" }, seenOf(planned), since(planned));
  const next = of("Ibarra house"); addJob(ws, { site: next.site.id, state: "visit", why: "", visit_on: iso(last + 4), visitor: "Ray" }, seenOf(next), since(next));
  const wait = of("Quintero house"); addJob(ws, { site: wait.site.id, state: "waiting", why: "The owner has the panels washed next week. Look again after that.", visit_on: null, visitor: "" }, seenOf(wait), since(wait));
  const known = of("Whitlock house"); addJob(ws, { site: known.site.id, state: "explained", why: "The new dormer shades six panels all afternoon. The owner knows and accepts it.", visit_on: null, visitor: "" }, seenOf(known), since(known));
  // One repair that worked and one that did not.
  const then = (s: Stand, start: number, seen: object) => ({ ...seenOf(s), ...seen, state: "low", since: iso(last - start) });
  const me = { ...ws, role: "owner" as const }, good = of("Castellanos house"), g = addJob(ws, { site: good.site.id, state: "visit", why: "", visit_on: iso(last - 34), visitor: "Mo" }, then(good, 118, { day: iso(last - 40), level: 0.52, reason: "part", other: null, lost: { low: 980, high: 1180, days: 78, made: 1170, normal: 2250 } }), iso(last - 117));
  changeJob(me, g.id, { state: "done", cause: "Breaker, fuse or disconnect", found: "One of two string fuses was blown. Replaced both, checked torque and measured both strings: within 2% of each other.", fixed_on: iso(last - 33) });
  const bad = of("Ferreira house"), b = addJob(ws, { site: bad.site.id, state: "visit", why: "", visit_on: iso(last - 26), visitor: "Mo" }, seenOf(bad), since(bad));
  changeJob(me, b.id, { state: "done", cause: "Wiring or connector", found: "Loose connector on string 2, remade it. The string read normal when we left.", fixed_on: iso(last - 26) });
  for (const [j, at] of [[j1, last - 1], [g, last - 40], [b, last - 30]] as const) data.update("job", j.id, { created_at: stamp(at), updated_at: stamp(at) });
  const c = of("Kowalczyk house"), draft = addClaim(ws, c.site.id, null, claimFacts(c, f.tracks, "Three Ladders Solar")); changeClaim(ws, draft.id, { addressed: "The inverter maker's warranty desk" });
  const o = of("Okafor house"), full = addClaim(ws, o.site.id, null, claimFacts(o, f.tracks, "Three Ladders Solar"));
  changeClaim(ws, full.id, { addressed: "The inverter maker's warranty desk", part: "Inverter 2", serial: "SAMPLE-0002", cause: "On site the second inverter did not start with 380 V DC at its input and grid voltage present. Its screen stayed dark.", ask: "A replacement inverter and the standard labor allowance.", state: "final" });
  said("visit.planned", "Delacroix house"); said("visit.written up", "Castellanos house"); said("claim.finished", "Okafor house");
}
