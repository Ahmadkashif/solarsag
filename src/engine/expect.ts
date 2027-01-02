import { yearDay } from "./days.ts";
import { clamp, mean, median, quantile, spread } from "./stats.ts";
import { apart, clearDay } from "./sun.ts";

export type Unit = {
  id: string; lat: number; lon: number; elevation?: number;
  /** Size of the panels in kW. */
  kw: number;
  /** Degrees. Empty when nobody knows; then a south roof at 20 degrees is assumed and the design check is left out. */
  tilt: number | null; azimuth: number | null;
  /** Day number of the first entry. One entry a day; null when the export has no figure for that day. */
  first: number; kwh: (number | null)[]; peak?: (number | null)[];
};
/** How a system's weather is worked out. Shown to the user on every system. */
export type Basis = "many" | "two" | "alone";

export const RULES = {
  /** Neighbours further away than this see other weather. */
  km: 40, mostNeighbours: 15,
  /** Share of a cloudless day's sunlight that leaves the inverter, for the check against the design. Inverter, wiring, heat, dirt and mismatch together. */
  design: 0.77,
  /** Days used to learn what is normal for a system. */
  learn: 365, least: 60,
  /** Days used after panels were added. The yearly shape is kept from before. */
  again: 90,
  /** Panels slowly give less. This much a year is ordinary and raises no flag. Measured on the tuning systems. */
  ageing: 0.007,
};

export type Track = {
  unit: Unit; basis: Basis; near: number[]; from: number; to: number;
  /** Clear-day output by design, by day. */
  clear: Float64Array;
  /** kWh made, NaN when unknown. */
  made: Float64Array;
  /** What the neighbours managed that day against their own good days: 1 is a good clear day. NaN when unknown. */
  weather: Float64Array;
  /** What the neighbors made that day against a cloudless day by design: output for their size. Neighbors that are clearly weaker than the better ones are left out, or several weak roofs in one town would hide each other. NaN when unknown. */
  peers: Float64Array;
  /** Normal output of this system for that day and that weather. NaN when unknown. */
  expected: Float64Array;
  /** Days on which this system was started or changed in size. The last one that matters is used to learn from. */
  starts: number[];
  /** First day after the first learning. */
  ready: number;
  /** Later stretches of learning, after panels were added: first and last day. */
  relearn: [number, number][];
  /** Good clear days in the learning time against the design. */
  level: number;
  /** Without neighbours: the better days of the last 30 against a clear day. */
  best?: Float64Array;
  /** The same system judged only by its own best days. A drop must show in both. */
  solo?: Track;
  /** Ordinary scatter of one day, as a share of that day's normal output. */
  scatter: number;
};

const SMOOTH = 30;
/** A smooth yearly shape from pairs of (made, expected), 1 on average. Places without enough days nearby stay at 1. */
function season(days: number[], made: number[], norm: number[]): Float64Array {
  const a = new Float64Array(365), b = new Float64Array(365), out = new Float64Array(365).fill(1);
  days.forEach((d, i) => { const k = Math.min(364, yearDay(d)); a[k]! += made[i]!; b[k]! += norm[i]!; });
  for (let k = 0; k < 365; k++) {
    let x = 0, y = 0, n = 0;
    for (let j = -SMOOTH; j <= SMOOTH; j++) { const i = (k + j + 365) % 365; if (b[i]! > 0) { x += a[i]!; y += b[i]!; n++; } }
    if (n >= 15 && y > 0) out[k] = clamp(x / y, 0.4, 1.6);
  }
  return out;
}

export function clearYear(u: Unit): Float64Array {
  const roof = { lat: u.lat, tilt: u.tilt ?? 20, azimuth: u.azimuth ?? 180, elevation: u.elevation }, base = Math.round(Date.UTC(2023, 0, 1) / 864e5), out = new Float64Array(365);
  for (let k = 0; k < 365; k++) out[k] = u.kw * clearDay(roof, base + k);
  return out;
}

export function neighbours(units: Unit[], most = RULES.mostNeighbours): number[][] {
  return units.map((u, i) => units.map((v, j) => [j, i === j ? Infinity : apart(u, v)] as const).filter(([, d]) => d <= RULES.km).sort((a, b) => a[1] - b[1]).slice(0, most).map(([j]) => j));
}

/** Works out normal output for every system on every day up to `to`. Nothing after `to` is looked at. */
export function trackFleet(units: Unit[], to: number, near = neighbours(units)): Track[] {
  const from = Math.min(...units.map((u) => u.first)), n = to - from + 1;
  const raw = units.map((u) => {
    const year = clearYear(u), clear = new Float64Array(n), made = new Float64Array(n).fill(NaN);
    for (let i = 0; i < n; i++) clear[i] = year[Math.min(364, yearDay(from + i))]!;
    u.kwh.forEach((x, i) => { const k = u.first + i - from; if (k < n && x !== null && x >= 0 && x < clear[k]! * 3) made[k] = x; });
    return { clear, made };
  });
  // A system against its own good days, in blocks of 30 days, so a neighbour with a fault or new panels still tells the weather.
  const own = raw.map(({ clear, made }) => {
    const out = new Float64Array(n).fill(NaN);
    let top = NaN;
    for (let s = 0; s < n; s += 30) {
      const r: number[] = [];
      for (let i = Math.max(0, s - 60); i < Math.min(n, s + 30); i++) if (made[i]! > 0.02 * clear[i]!) r.push(made[i]! / clear[i]!);
      if (r.length >= 20) top = quantile(r, 0.9);
      if (top > 0.05) for (let i = s; i < Math.min(n, s + 30); i++) out[i] = made[i]! / clear[i]! / top;
    }
    return out;
  });
  // The good days of each system's last year against the design. Only for the comparison by size.
  const good = raw.map(({ clear, made }) => { const r: number[] = []; for (let k = n - 1; k >= 0 && r.length < 365; k--) if (made[k]! > 0.02 * clear[k]!) r.push(made[k]! / clear[k]!); return r.length >= 20 ? quantile(r, 0.9) : NaN; });
  return units.map((unit, i) => {
    const weather = new Float64Array(n).fill(NaN), peers = new Float64Array(n).fill(NaN), list = near[i]!, tops = list.map((j) => good[j]!).filter((x) => x > 0), least = tops.length >= 3 ? 0.65 * quantile(tops, 0.75) : 0;
    // Only days on which this system reported too say how many neighbours it really has.
    let both = 0, three = 0, one = 0; const heard = list.map(() => 0);
    if (list.length) for (let k = 0; k < n; k++) {
      const w: number[] = [], p: number[] = [], mine = raw[i]!.made[k]! >= 0; if (mine) both++;
      list.forEach((j, at) => { const x = own[j]![k]!; if (!Number.isNaN(x)) { w.push(x); if (mine) heard[at]!++; } const y = raw[j]!.made[k]! / raw[j]!.clear[k]!; if (y >= 0 && !(good[j]! < least)) p.push(y); });
      if (mine && w.length) { one++; if (w.length >= 3) three++; }
      // Of two neighbours the better one counts: a fault can only pull a system down.
      if (w.length) weather[k] = w.length >= 3 ? median(w) : Math.max(...w);
      if (p.length) peers[k] = p.length >= 3 ? median(p) : Math.max(...p);
    }
    const basis: Basis = three > both / 2 ? "many" : one > both / 2 ? "two" : "alone";
    const track: Track = { unit, basis, near: list.filter((_, at) => heard[at]! > 0), from, to, ...raw[i]!, weather, peers, expected: new Float64Array(n).fill(NaN), starts: [], relearn: [], ready: Infinity, level: NaN, scatter: 0.25 };
    return judge(track);
  });
}

/** For a system with no neighbour, the weather is read from its own output: its better days of the last 30, against a clear day.
 *  Kept in a sorted window, because this runs for every day of every system. */
function bestDays(t: Track): Float64Array {
  const n = t.made.length, out = new Float64Array(n).fill(NaN), win: number[] = [], place = (x: number) => { let a = 0, b = win.length; while (a < b) { const m = (a + b) >> 1; if (win[m]! < x) a = m + 1; else b = m; } return a; };
  for (let i = 0; i < n; i++) {
    const x = t.made[i]! / t.clear[i]!, gone = i >= 30 ? t.made[i - 30]! / t.clear[i - 30]! : NaN;
    if (!Number.isNaN(x)) win.splice(place(x), 0, x);
    if (!Number.isNaN(gone)) win.splice(place(gone), 1);
    if (win.length >= 12) { const p = (win.length - 1) * 0.85, j = Math.floor(p); out[i] = win[j]! + ((win[j + 1] ?? win[j]!) - win[j]!) * (p - j); }
  }
  return out;
}

/** The same system and weather with another record of its own output. */
export const refit = (t: Track, made: Float64Array): Track => judge({ ...t, made, expected: new Float64Array(made.length).fill(NaN), starts: [], relearn: [], ready: Infinity, level: NaN, scatter: 0.25 });
const fresh = (t: Track): Track => ({ ...t, solo: undefined, expected: new Float64Array(t.made.length).fill(NaN), starts: [], relearn: [] });
function judge(t: Track): Track {
  if (t.basis === "alone") return fit(t);
  const solo = fit({ ...fresh(t), basis: "alone" }), out = fit({ ...fresh(t) }, solo.starts.slice(1));
  // Neighbours that never overlap enough are no use.
  return Number.isFinite(out.ready) ? { ...out, solo } : solo;
}

/** `grew`: days on which its own best days jumped. Without one of those nearby, a better score only means that a neighbor got worse. */
function fit(t: Track, grew: number[] | null = null): Track {
  const n = t.made.length, alone = t.basis === "alone", start = t.made.findIndex((x, i) => x > 0 && (alone || t.weather[i]! > 0));
  if (start < 0) return t;
  if (alone) t.best = bestDays(t);
  const learn = (a: number, keep: Float64Array | null): { shape: Float64Array; level: number; end: number } | null => {
    const days: number[] = [], made: number[] = [], norm: number[] = [];
    let end = a; const was = (k: number) => (keep ? keep[Math.min(364, yearDay(t.from + k))]! : 1);
    for (let k = a; k < n && k < a + (keep ? RULES.again : RULES.learn); k++) {
      end = k + 1; const y = t.made[k]!;
      if (alone) { const e = t.best![k]!; if (e > 0) { days.push(t.from + k); made.push(e * t.clear[k]!); norm.push(t.clear[k]! * was(k)); } }
      else if (y > 0 && t.weather[k]! > 0.05) { days.push(t.from + k); made.push(y); norm.push(t.clear[k]! * t.weather[k]! * was(k)); }
    }
    if (days.length < RULES.least) return null;
    const ratio = made.map((x, i) => x / norm[i]!), level = alone ? median(ratio) : median(ratio.filter((_, i) => norm[i]! > 0.3 * t.clear[days[i]! - t.from]!).length ? ratio.filter((_, i) => norm[i]! > 0.3 * t.clear[days[i]! - t.from]!) : ratio);
    const shape = keep ?? (days.length >= 270 ? season(days, made, norm.map((x) => x * level)) : new Float64Array(365).fill(1));
    return { shape, level, end };
  };
  let a = start, m = learn(a, null);
  if (!m) return t;
  t.starts = [t.from + a]; t.ready = t.from + m.end; t.level = m.level;
  const fill = (i0: number) => { for (let k = i0; k < n; k++) { const w = alone ? 1 : t.weather[k]!; t.expected[k] = t.clear[k]! * m!.level * m!.shape[Math.min(364, yearDay(t.from + k))]! * w * (1 - RULES.ageing) ** (Math.max(0, k - i0 - 180) / 365); } };
  // From the second year on, normal is what this roof gave at this time of year before, against the weather then. The middle of up to three years,
  // so one bad year does not become normal. Trees grow and habits of the light change, which one learning year can't show.
  const top = new Float64Array(n + 1), under = new Float64Array(n + 1), many = new Float64Array(n + 1);
  for (let k = 0; k < n; k++) {
    const y = alone ? t.best![k]! * t.clear[k]! : t.made[k]!, w = alone ? t.clear[k]! : t.clear[k]! * t.weather[k]!, ok = y > 0.02 * t.clear[k]! && w > 0.05 * t.clear[k]!;
    top[k + 1] = top[k]! + (ok ? y : 0); under[k + 1] = under[k]! + (ok ? w : 0); many[k + 1] = many[k]! + (ok ? 1 : 0);
  }
  const roll = (i0: number) => { for (let k = i0 + 365 + SMOOTH; k < n; k++) {
    const past: number[] = [];
    for (let j = 1; j <= 3; j++) { const c = k - 365 * j, x = Math.max(i0, c - SMOOTH), z = c + SMOOTH + 1; if (c < i0) break; if (many[z]! - many[x]! >= 15) past.push((top[z]! - top[x]!) / (under[z]! - under[x]!) * (1 - RULES.ageing) ** j); }
    if (past.length) t.expected[k] = t.clear[k]! * (alone ? 1 : t.weather[k]!) * (past.length === 2 ? mean(past) : median(past));
  } };
  fill(a); roll(a);
  // More output than ever, and it stays: panels were added. Learn again from there.
  for (let k = m.end + 45; k < n; k++) {
    const r = alone ? t.best![k]! * t.clear[k]! / t.expected[k]! : levelOf(t, k, 45);
    if (r > 1.25 && (alone ? t.best![k - 30]! * t.clear[k - 30]! / t.expected[k - 30]! > 1.2 : levelOf(t, k, 15) > 1.2)) {
      if (grew && !grew.some((g) => Math.abs(g - t.from - k + 44) <= 75)) continue;
      const b = k - 44, again = learn(b, m.shape);
      if (again) { m = again; t.starts.push(t.from + b); t.relearn.push([t.from + b, t.from + m.end - 1]); t.level = m.level; fill(b); roll(b); k = b + RULES.again; }
      else break;
    }
  }
  const miss: number[] = [];
  for (let k = a; k < Math.min(n, t.ready - t.from); k++) { const e = t.expected[k]!, y = t.made[k]!; if (y > 0 && e > 0.3 * t.clear[k]! * t.level) miss.push(y / e); }
  if (miss.length >= 30) t.scatter = clamp(spread(miss), 0.03, 0.6);
  return t;
}

/** Made against normal over the last `want` days that count, looking back from place `k`. 1 is normal. */
export function levelOf(t: Track, k: number, want: number, floor = -1): number {
  if (t.basis === "alone") { const e = t.best![k]!; return e * t.clear[k]! / t.expected[k]!; }
  let a = 0, b = 0, c = 0;
  for (let i = k; i > Math.max(floor, k - want * 3) && c < want; i--) { const y = t.made[i]!, e = t.expected[i]!; if (y >= 0 && e > 0) { a += y; b += e; c++; } }
  return c >= Math.min(want, 5) && b > 0 ? a / b : NaN;
}
