/** How often "several neighbors are low too" is said, and when it should be. node measure/around.ts [dir with split.json]
 *  Made-up towns where many roofs break within 60 days, and the tuning systems as they are. The held-back systems are never read here. */
import { neighbours, trackFleet, type Unit } from "../src/engine/expect.ts";
import { lowAround } from "../src/engine/around.ts";
import { lost } from "../src/engine/lost.ts";
import { look } from "../src/engine/watch.ts";
import { load } from "./load.ts";

const DROPS = [0.1, 0.13, 0.16, 0.2, 0.25], SHARES = [0.25, 0.34, 0.5], pc = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : "-").padStart(5);
const head = DROPS.flatMap((d) => SHARES.map((s) => `${d}/${s}`));
const N = 3 * 365 + 230, first = 19500, SIZES = [0.2, 0.33, 0.5, 1];
function town(seed: number, broken: number) {
  let s = seed * 7919 + broken; const r = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; }, g = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  const lat = 30 + r() * 13, amp = 0.16 + (lat - 30) * 0.018, turn = Math.floor(r() * 365), size = SIZES[seed % 4]!; let c = 0;
  const sky = Array.from({ length: N }, () => { c = 0.5 * c + 0.9 * g(); return Math.min(1, Math.max(0.08, 1.04 - 0.36 * Math.max(0, c + 0.2))); }), truth: { at: number; loss: number[] }[] = [];
  const units: Unit[] = Array.from({ length: 24 }, (_, i) => {
    const kw = 4 + r() * 7, own = 0.85 + r() * 0.25, at = i < broken ? N - 200 + Math.floor(r() * 60) : Infinity, tilt = 0.75 + r() * 0.5, loss: number[] = [];
    const kwh = sky.map((w, d) => { const full = Math.max(0, kw * 4.6 * own * (1 + amp * tilt * Math.cos((2 * Math.PI * (d + turn)) / 365.25)) * Math.min(1, Math.max(0.05, w + g() * 0.05)) * (1 + g() * 0.03)), y = d >= at ? full * (1 - size) : full; loss.push(full - y); return r() < 0.01 ? null : Math.round(y * 10) / 10; });
    truth.push({ at, loss }); return { id: `${i}`, lat: lat + (r() - 0.5) * 0.2, lon: -100 + (r() - 0.5) * 0.2, kw, tilt: r() < 0.5 ? null : 20, azimuth: null, first, kwh };
  });
  return { units, truth, size };
}
const cell = () => head.map(() => 0);
if (!process.env.REAL) {
console.log(`made-up towns, read 30 days after a roof was found. Columns: drop/share of neighbors\n${"broken of 24".padEnd(38)}${head.map((h) => h.padStart(10)).join("")}`);
for (const broken of [3, 6, 9, 12, 16, 20]) {
  const all = cell(), miss = cell(), ok = cell(); let n = 0, held = 0, under = 0;
  for (let seed = 1; seed <= 16; seed++) {
    const { units, truth } = town(seed, broken), T = trackFleet(units, first + N - 1);
    T.forEach((t, i) => {
      const { at, loss } = truth[i]!; if (!Number.isFinite(at)) return; let hit = 0; for (let d = at; d < N && !hit; d++) { const s = look(t, first + d).state; if (s === "low" || s === "silent") hit = d; } if (!hit) return;
      const day = Math.min(N - 1, hit + 30), l = look(t, first + day); if (l.since === null) return; const q = lost(t, l.since, first + day); let real = 0; for (let d = at; d <= day; d++) if (units[i]!.kwh[d] !== null) real += loss[d]!;
      n++; const good = real >= q.low && real <= q.high; if (good) held++; else if (real > q.high) under++;
      let c = 0; for (const drop of DROPS) { for (const share of SHARES) { if (lowAround(T, t, first + day, { drop, share, least: 2 })) { all[c]!++; if (good) ok[c]!++; else miss[c]!++; } c++; } }
    });
  }
  console.log(`${broken}: ${n} found, range holds ${pc(held, n)}, too small ${pc(under, n)}`); console.log(`${"  told, of ranges that missed".padEnd(38)}${miss.map((x) => pc(x, n - held).padStart(10)).join("")}`); console.log(`${"  told, of ranges that held".padEnd(38)}${ok.map((x) => pc(x, held).padStart(10)).join("")}`);
}
}
const dir = process.argv[2];
if (dir) {
  const U = load(dir, "tune"), to = Math.max(...U.map((u) => u.first + u.kwh.length - 1)), T = trackFleet(U, to, neighbours(U));
  for (const [name, dark] of [["April to October", false], ["November to March", true]] as const) for (const flagged of [false, true]) {
    const got = cell(); let n = 0;
    T.forEach((t, i) => { if (t.basis === "alone" || !Number.isFinite(t.ready)) return; const end = U[i]!.first + U[i]!.kwh.length - 1; for (let d = t.ready + 30 + (i % 28); d <= end; d += 28) { const m = new Date(d * 864e5).getUTCMonth(); if ((m >= 10 || m <= 2) !== dark || (look(t, d).state === "low") !== flagged) continue; n++; let c = 0; for (const drop of DROPS) { for (const share of SHARES) { if (lowAround(T, t, d, { drop, share, least: 2 })) got[c]!++; c++; } } } });
    console.log(`${`tuning, ${name}, ${flagged ? "flagged low" : "not flagged"}, ${n} looks`.padEnd(52)}${got.map((x) => pc(x, n).padStart(10)).join("")}`);
  }
}
