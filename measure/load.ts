/** Reads the public daily records kept outside this repository. Nothing that names a system leaves this folder. */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { num } from "../src/engine/days.ts";
import type { Unit } from "../src/engine/expect.ts";
type Row = { id: string; lat: number; lon: number; kw: number; tilt: number | null; az: number | null; side: string; area: string };
export type Loaded = Unit & { area: string };
export function load(dir: string, side: string): Loaded[] {
  const out: Loaded[] = [];
  for (const s of JSON.parse(readFileSync(join(dir, "split.json"), "utf8")) as Row[]) {
    const p = join(dir, side, `${Number(s.id)}.csv`); if (s.side !== side || !existsSync(p)) continue;
    const kwh = new Map<number, number>(), peak = new Map<number, number>(); let cols: string[] = [];
    for (const line of readFileSync(p, "utf8").split("\n")) {
      if (line.startsWith("#") || !line) continue;
      const c = line.split(","); if (!/^\d{4}-/.test(c[0]!)) { cols = c; continue; }
      const d = num(c[0]!), e = cols.findIndex((x) => /energy.*sum/.test(x)), m = cols.findIndex((x) => /power.*max/.test(x));
      if (c[e]) kwh.set(d, Number(c[e])); if (c[m]) peak.set(d, Number(c[m]));
    }
    if (kwh.size < 200) continue;
    const days = [...kwh.keys()], first = days.reduce((a, b) => Math.min(a, b)), last = days.reduce((a, b) => Math.max(a, b));
    const k = <T>(m: Map<number, T>) => Array.from({ length: last - first + 1 }, (_, i) => m.get(first + i) ?? null);
    // A tilt of 1 stands for "not given" in this set.
    const known = s.tilt !== null && s.tilt !== 1 && s.az !== null;
    out.push({ id: s.id, area: s.area, lat: s.lat, lon: s.lon, kw: s.kw, tilt: known ? s.tilt : null, azimuth: known ? s.az : null, first, kwh: k(kwh), peak: k(peak) });
  }
  return out;
}
