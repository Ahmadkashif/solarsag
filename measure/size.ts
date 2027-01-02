/** What the comparison by size adds: new flags on untouched records, and weak roofs found. node measure/size.ts <dir with split.json> <tune|held> */
import { neighbours, trackFleet, refit } from "../src/engine/expect.ts";
import { sized } from "../src/engine/size.ts";
import { look } from "../src/engine/watch.ts";
import { load } from "./load.ts";

const [dir, side] = process.argv.slice(2) as [string, string], U = load(dir, side), to = Math.max(...U.map((u) => u.first + u.kwh.length - 1)), near = neighbours(U);
const pc = (a: number, b: number) => `${b ? Math.round((100 * a) / b) : 0}%`;
for (const [name, list] of Object.entries({ all: near, two: near.map((n) => n.slice(0, 2)), none: near.map(() => [] as number[]) })) {
  const T = trackFleet(U, to, list), a = { years: 0, old: 0, now: 0, ask: 0, size: 0, systems: 0, endFlag: 0, endAsk: 0, oldClean: 0, clean: 0, early: 0, earlyYears: 0 }, weak = [0.5, 0.6, 0.7, 0.8].map((s) => ({ s, n: 0, flag: 0, ask: 0, young: 0, old: 0 })), broke = { n: 0, flag: 0, old: 0 };
  T.forEach((t, i) => {
    const u = U[i]!, end = u.first + u.kwh.length - 1; if (!Number.isFinite(t.ready) || t.ready + 90 > end) return; a.systems++;
    const calm = { old: 99, now: 99, ask: 99, size: 99 }, hitAny = { old: false, now: false }, bump = (k: keyof typeof calm, on: boolean) => { if (on) { if (calm[k] >= 5) a[k]++; calm[k] = 0; } else calm[k]++; return on; };
    let early = false;
    // The first year, when only a full stop could be seen before.
    for (let d = u.first + 60; d < t.ready; d += 7) { a.earlyYears += 7 / 365.25; if (sized(t, d).tier === "flag") early = true; } if (early) a.early++;
    // Every seven days from the end of the first year, as in score.ts.
    for (let d = t.ready; d <= end; d += 7) { a.years += 7 / 365.25; const s = look(t, d).state, can = s === "fine" || s === "learning" || s === "unsure", z = can ? sized(t, d).tier : "none"; if (bump("old", s === "low")) hitAny.old = true; if (bump("now", s === "low" || z === "flag")) hitAny.now = true; bump("size", z === "flag"); bump("ask", z === "ask"); }
    if (!hitAny.old) a.oldClean++; if (!hitAny.now) a.clean++;
    const last = sized(t, end).tier; if (last === "flag") a.endFlag++; if (last === "ask") a.endAsk++;
    // Made-up weak roofs, on systems that give at least 90% of what their size says.
    const z = sized(t, end), half = Math.min(end, u.first + 180); if (!(z.level >= 0.9)) return;
    for (const w of weak) { const x = refit(t, t.made.map((y) => y * w.s)), q = sized(x, end).tier; w.n++; if (q === "flag") w.flag++; if (q === "ask") w.ask++; if (sized(x, half).tier === "flag") w.young++; if (look(x, end).state === "low" && look(t, end).state !== "low") w.old++; }
    const at = u.first + 240 - t.from, x = refit(t, t.made.map((y, k) => (k >= at ? y / 2 : y))), later = Math.min(end, u.first + 730); broke.n++; if (sized(x, later).tier === "flag" || look(x, later).state === "low") broke.flag++; if (look(x, later).state === "low") broke.old++;
  });
  const y = (n: number) => (100 * n / a.years).toFixed(1);
  console.log(`\n${side}, ${name}: ${a.systems} systems, ${a.years.toFixed(0)} years. New flags per 100 system years: before ${y(a.old)}, now ${y(a.now)} (by size ${y(a.size)}), asked once ${y(a.ask)}. Never flagged: before ${pc(a.oldClean, a.systems)}, now ${pc(a.clean, a.systems)}. On the last day by size: flagged ${pc(a.endFlag, a.systems)}, asked ${pc(a.endAsk, a.systems)}. Flagged by size in the first year: ${pc(a.early, a.systems)} of systems`);
  for (const w of weak) console.log(`  at ${w.s * 100}% from the first day, n ${w.n}: flagged on the last day ${pc(w.flag, w.n)}, asked ${pc(w.ask, w.n)}, flagged after six months ${pc(w.young, w.n)}, flagged before this change ${pc(w.old, w.n)}`);
  console.log(`  half since month 8, looked at after two years, n ${broke.n}: flagged ${pc(broke.flag, broke.n)}, before this change ${pc(broke.old, broke.n)}`);
}
