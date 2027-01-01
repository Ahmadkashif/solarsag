import { num } from "../days.ts";

/** What a column holds. "energy" is made in that row's time, "total" is a meter that only goes up, "power" is a reading at that moment. */
export type Holds = "day" | "name" | "part" | "energy" | "total" | "power" | "peak" | "skip";
export type Scale = "Wh" | "kWh" | "MWh" | "W" | "kW";
export type Column = { holds: Holds; scale: Scale; /** The heading without its unit: the system or inverter it speaks of. */ label: string };
export type Layout = { head: number; columns: Column[]; /** How 3/4/2026 is written. */ order: "mdy" | "dmy" };
export type Wrong = { row: number; why: string };
/** One day of one named thing. null: a row for that day, but no figure in it. */
export type Taken = { label: string; part: string; days: Map<number, { kwh: number | null; peak: number | null }> };

export const numberOf = (s: string): number | null => {
  let t = s.trim().replace(/\s|kwh|wh|kw|w$/gi, "");
  if (!t) return null;
  if (/^-?\d{1,3}(\.\d{3})*,\d+$/.test(t) && !/^-?\d{1,3},\d{3}$/.test(t)) t = t.replace(/\./g, "").replace(",", ".");
  t = t.replace(/,/g, "");
  return /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t) ? Number(t) : null;
};
const blank = (s: string) => /^\s*(|n\/?a|null|none|nan|-+|no data)\s*$/i.test(s);

export type When = { day: number; minute: number | null };
const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
export function whenOf(s: string, order: "mdy" | "dmy" = "mdy"): When | null {
  const t = s.trim().toLowerCase().replace(/,/g, " ").replace(/\s+/g, " ").replace(/^(mon|tue|wed|thu|fri|sat|sun)[a-z]* /, "");
  let m: RegExpExecArray | null, y: number, mo: number, d: number, rest: string;
  if ((m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(.*)$/.exec(t))) [y, mo, d, rest] = [+m[1]!, +m[2]!, +m[3]!, m[4]!];
  else if ((m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?!\d)(.*)$/.exec(t))) { [mo, d] = order === "mdy" ? [+m[1]!, +m[2]!] : [+m[2]!, +m[1]!]; y = +m[3]!; rest = m[4]!; }
  else if ((m = /^(\d{1,2})[ -]([a-z]{3})[a-z]*\.?[ -](\d{4}|\d{2})(?!\d)(.*)$/.exec(t))) [d, mo, y, rest] = [+m[1]!, MONTHS.indexOf(m[2]!) + 1, +m[3]!, m[4]!];
  else if ((m = /^([a-z]{3})[a-z]*\.? (\d{1,2}) (\d{4})(.*)$/.exec(t))) [mo, d, y, rest] = [MONTHS.indexOf(m[1]!) + 1, +m[2]!, +m[3]!, m[4]!];
  else return null;
  if (y < 100) y += 2000;
  const date = new Date(Date.UTC(y, mo - 1, d)); if (y < 1990 || y > 2100 || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return null;
  const c = /(\d{1,2}):(\d{2})(?::\d{2})?(?:\.\d+)? ?(am|pm)?/.exec(rest), h = c ? (+c[1]! % (c[3] ? 12 : 24)) + (c[3] === "pm" ? 12 : 0) : 0;
  return { day: num(date.toISOString().slice(0, 10)), minute: c ? h * 60 + +c[2]! : null };
}

const unitIn = (h: string): Scale | null => { const m = /(?:^|[^a-z])(mwh|kwh|wh|kw|w)(?:[^a-z]|$)/i.exec(h.replace(/watt-?hours?/i, " wh ").replace(/kilowh/i, "kwh")); return m ? ({ mwh: "MWh", kwh: "kWh", wh: "Wh", kw: "kW", w: "W" } as const)[m[1]!.toLowerCase() as "wh"] : null; };
export const labelOf = (h: string) => h.replace(/[([]\s*(mwh|kwh|wh|kw|w)\s*[)\]]/gi, " ").replace(/(^|[\s_-])(mwh|kwh|wh|kw)($|[\s_-])/gi, " ").replace(/\b(daily|day|total|ac|energy|production|produced|generation|generated|yield|output|power|peak|max(imum)?|lifetime|cumulative|system)\b/gi, " ").replace(/[_\s]+/g, " ").replace(/^[\s:,-]+|[\s:,-]+$/g, "").trim();

/** A first guess at the layout. A person checks it before anything is saved. */
export function guess(rows: string[][]): Layout {
  let head = -1;
  for (let i = 0; i < Math.min(rows.length, 60) && head < 0; i++) {
    const r = rows[i]!, below = rows.slice(i + 1, i + 6).filter((x) => x.join("").trim());
    if (r.filter((c) => c.trim()).length >= 2 && !r.some((c) => whenOf(c)) && below.length && below.filter((b) => b.some((c) => whenOf(c) ?? whenOf(c, "dmy"))).length > below.length * 0.6) head = i;
  }
  const names = rows[head] ?? [], body = rows.slice(head + 1, head + 400).filter((r) => r.join("").trim()), col = (i: number) => {
    const c = body.map((r) => r[i] ?? ""); if (c.some((x) => !blank(x)) || rows.length <= head + 400) return c;
    // A system that was added later starts with empty cells: read on to where its figures begin.
    return rows.slice(head + 400).map((r) => r[i] ?? "").filter((x) => !blank(x)).slice(0, 400);
  };
  const width = Math.max(names.length, ...body.slice(0, 20).map((r) => r.length));
  let dayAt = -1; const dates: string[] = [];
  const columns = Array.from({ length: width }, (_, i): Column => {
    const h = names[i] ?? "", c = col(i), full = c.filter((x) => !blank(x)), dated = full.filter((x) => whenOf(x) ?? whenOf(x, "dmy")).length, numbers = full.filter((x) => numberOf(x) !== null).length, unit = unitIn(h), one = (holds: Holds, scale: Scale = "kWh"): Column => ({ holds, scale, label: labelOf(h) });
    if (full.length && dated > full.length * 0.6 && numbers < full.length) { if (dayAt < 0) { dayAt = i; dates.push(...full); return one("day"); } return one("skip"); }
    if (!full.length) return unit === "Wh" || unit === "kWh" || unit === "MWh" ? one("energy", unit) : one("skip");
    if (!unit && /^(inverter|string|panel|module|device|serial|component)s?( (id|name|no\.?|number|serial|#))?$/i.test(h.trim())) return one("part");
    if (!unit && /^(system|site|customer|plant|array)( (id|name|no\.?|number|#))?$/i.test(h.trim())) return one("name");
    if (numbers > full.length * 0.6) {
      if (/consum|import|export|grid|load|usage|used|battery|charge|irradi|temp|volt|current|amps|%|percent|expected|estimate|status|revenue|saving|\bid\b|co2/i.test(h)) return one("skip");
      if (unit === "W" || unit === "kW" || (!unit && /power/i.test(h))) return one(/peak|max/i.test(h) ? "peak" : "power", unit ?? "kW");
      const v = c.map(numberOf).filter((x): x is number => x !== null), up = v.length > 5 && v.at(-1)! > v[0]! && v.every((x, j) => !j || x >= v[j - 1]!) && v[0]! > 3 * ((v.at(-1)! - v[0]!) / v.length);
      return one(/lifetime|cumul|meter|odometer/i.test(h) || up ? "total" : "energy", unit ?? "kWh");
    }
    if (/inverter|string|panel|module|device|serial|component/i.test(h)) return one("part");
    if (/system|site|customer|name|plant|array|home|address/i.test(h)) return one("name");
    return one("skip");
  });
  // Power beside energy says the same thing twice.
  if (columns.some((c) => c.holds === "energy" || c.holds === "total")) for (const c of columns) if (c.holds === "power") c.holds = "skip";
  if (columns.some((c) => c.holds === "energy")) { const e = new Set(columns.filter((c) => c.holds === "energy").map((c) => c.label)); for (const c of columns) if (c.holds === "total" && e.has(c.label)) c.holds = "skip"; }
  const second = dates.some((x) => { const m = /^\s*(\d{1,2})[-/.](\d{1,2})[-/.]\d/.exec(x); return m && +m[1]! > 12; });
  return { head, columns, order: second ? "dmy" : "mdy" };
}

const ENERGY: Record<Scale, number> = { Wh: 0.001, kWh: 1, MWh: 1000, W: 0.001, kW: 1 };
export type Read = { taken: Taken[]; wrong: Wrong[]; from: number; to: number; rows: number; /** Minutes between rows; null for one row a day. */ step: number | null };

/** Adds a file up to days. A day with no figure stays unknown. A part day is kept only when at least 9 in 10 of the usual rows are there. */
export function take(rows: string[][], { head, columns, order }: Layout, plain = ""): Read {
  const at = (h: Holds) => columns.findIndex((c) => c.holds === h), dayAt = at("day"), nameAt = at("name"), partAt = at("part"), values = columns.flatMap((c, i) => (["energy", "total", "power"].includes(c.holds) ? [i] : [])), peaks = columns.flatMap((c, i) => (c.holds === "peak" ? [i] : []));
  type Cell = { day: number; minute: number; v: number | null };
  const all = new Map<string, { label: string; part: string; holds: Holds; cells: Cell[]; peak: Map<number, number> }>(), wrong: Wrong[] = []; let from = Infinity, to = -Infinity, used = 0;
  rows.slice(head + 1).forEach((r, i) => {
    const row = head + 2 + i; if (!r.join("").trim() || /^\s*(grand |sub-?)?(total|sum|average)s?\b/i.test(r.find((c) => c.trim()) ?? "")) return;
    const w = whenOf(r[dayAt] ?? "", order); if (!w) { wrong.push({ row, why: (r[dayAt] ?? "").trim() ? `"${r[dayAt]!.trim().slice(0, 40)}" is not a date.` : "There is no date." }); return; }
    const name = nameAt < 0 ? null : (r[nameAt] ?? "").trim(), part = partAt < 0 ? "" : (r[partAt] ?? "").trim().slice(0, 80); if (name === "") { wrong.push({ row, why: "There is no system name." }); return; }
    used++; from = Math.min(from, w.day); to = Math.max(to, w.day);
    for (const c of values) {
      const col = columns[c]!, text = r[c] ?? "", v = numberOf(text), label = (name ?? (values.length > 1 ? col.label || `Column ${c + 1}` : col.label || plain)).slice(0, 120), key = `${label}|${part}|${name !== null && values.length > 1 ? c : ""}`;
      if (v === null && !blank(text)) { wrong.push({ row, why: `"${text.trim().slice(0, 40)}" is not a number.` }); continue; }
      const scaled = v === null ? null : v * ENERGY[col.scale]; if (scaled !== null && scaled < -0.5) { wrong.push({ row, why: `${text.trim()} is below zero.` }); continue; }
      let s = all.get(key); if (!s) all.set(key, (s = { label, part, holds: col.holds, cells: [], peak: new Map() }));
      s.cells.push({ day: w.day, minute: w.minute ?? -1, v: scaled === null ? null : Math.max(0, scaled) });
      if (col.holds === "power" && scaled !== null) s.peak.set(w.day, Math.max(s.peak.get(w.day) ?? 0, scaled));
      const p = peaks.find((x) => columns[x]!.label === col.label) ?? (values.length === 1 ? peaks[0] : undefined), pv = p === undefined ? null : numberOf(r[p] ?? ""); if (pv !== null) s.peak.set(w.day, Math.max(s.peak.get(w.day) ?? 0, pv * ENERGY[columns[p!]!.scale]));
    }
  });
  let step: number | null = null;
  const taken = [...all.values()].map((s): Taken => {
    const by = new Map<number, Map<number, number | null>>(); for (const c of s.cells) { const d = by.get(c.day) ?? new Map<number, number | null>(); d.set(c.minute, c.v); by.set(c.day, d); }
    const days: Taken["days"] = new Map(), sorted = [...by.entries()].sort((a, b) => a[0] - b[0]), sizes = sorted.map(([, m]) => m.size).sort((a, b) => a - b), usual = sizes[Math.floor(sizes.length / 2)] ?? 1;
    if (usual > 1) { const gaps = sorted.flatMap(([, m]) => { const t = [...m.keys()].sort((a, b) => a - b); return t.slice(1).map((x, i) => x - t[i]!); }).sort((a, b) => a - b); step = gaps[Math.floor(gaps.length / 2)] ?? 15; }
    let before: number | null = null, seen = -1;
    for (const [day, m] of sorted) {
      const list = [...m.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v), got = list.filter((v): v is number => v !== null); let kwh: number | null = null;
      if (s.holds === "total") { const last = got.length ? Math.max(...got) : null; if (last !== null && before !== null && seen === day - 1 && last >= before) kwh = last - before; if (last !== null) { before = last; seen = day; } }
      else if (got.length && (usual === 1 || got.length >= usual * 0.9)) kwh = got.reduce((a, b) => a + b, 0) * (s.holds === "power" ? (step ?? 60) / 60 : 1);
      days.set(day, { kwh: kwh === null ? null : Math.round(kwh * 1000) / 1000, peak: s.peak.get(day) ?? null });
    }
    return { label: s.label, part: s.part, days };
  });
  return { taken, wrong, from, to, rows: used, step };
}
export const plainName = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
