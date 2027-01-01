/** node measure/results.ts <side> <all.json> <two.json> <none.json> <out.json>: the scorer's output, summed up for the method page. No system can be told from it. */
import { readFileSync, writeFileSync } from "node:fs";
import { median } from "../src/engine/stats.ts";
const [side, ...files] = process.argv.slice(2), out = files.pop()!, share = (a: number, b: number) => (b ? Math.round((100 * a) / b) : 0);
const all = Object.assign({}, ...files.map((f) => JSON.parse(readFileSync(f, "utf8"))));
const views = Object.fromEntries(Object.entries<any>(all).map(([name, r]) => {
  const a = r.alarms, per = (n: number) => Math.round((100 * n) / a.years);
  return [name, { systems: a.systems, years: Math.round(a.years), flags: { low: per(a.low), silent: per(a.silent), area: per(a.area), year80: per(a.simple), year70: per(a.simple7), year60: per(a.simple6) }, never: share(a.clean, a.systems),
    faults: Object.fromEntries(Object.entries<any>(r.faults).map(([k, t]) => [k, { n: t.n, found: share(t.found, t.n), year: t.year.map((v: number) => share(v, t.n)), days: median(t.wait), late: median(t.late), reason: share(t.right, t.found), either: share(t.either, t.found), off: Math.round(100 * median(t.loss)), held: share(t.held, t.loss.length), other: share(t.other, t.n) }])) }];
}));
writeFileSync(out, JSON.stringify({ side, views }));
