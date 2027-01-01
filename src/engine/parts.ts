/** Compares the inverters or strings of one roof with each other. They share the same sky, so no weather is needed. */
export type Part = { name: string; /** One entry a day, all parts from the same first day. */ kwh: (number | null)[] };
export type Odd = { name: string; /** Now against its own usual share: 1 is as before, measured against the other parts. */ ratio: number; since: number; dead: boolean };

export const PART = { days: 21, before: 365, gap: 0.2, least: 45 };
const middle = (a: number[]) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (s[(n - 1) >> 1]! + s[n >> 1]!) / 2 : NaN; };

/** Parts that give clearly less of the total than they used to. `k` is the place of the last day. */
export function oddParts(parts: Part[], k: number): Odd[] {
  if (parts.length < 2) return [];
  const sums = (a: number, b: number) => { const t = parts.map(() => 0); let n = 0; for (let i = Math.max(0, a); i <= b; i++) { const v = parts.map((p) => p.kwh[i]); if (v.some((x) => x === null || x === undefined)) continue; if (!v.some((x) => x! > 0)) continue; v.forEach((x, j) => (t[j]! += x!)); n++; } return { t, n }; };
  const was = sums(k - PART.days - PART.before, k - PART.days); if (was.n < PART.least || was.t.some((x) => x <= 0)) return [];
  const rel = (a: number, b: number, need: number) => { const now = sums(a, b); if (now.n < need) return null; const r = now.t.map((x, i) => x / now.n / (was.t[i]! / was.n)); return r.map((x, i) => { const rest = middle(r.filter((_, j) => j !== i)); return rest > 0 ? x / rest : 1; }); };
  const now = rel(k - PART.days + 1, k, 5); if (!now) return [];
  return parts.flatMap((p, i) => {
    if (!(now[i]! < 1 - PART.gap)) return [];
    // With two parts the better one looks high and the other low; only the low one is named.
    let since = k; for (let e = k; e >= 7; e--) { const r = rel(e - 6, e, 3); if (r && r[i]! > 1 - PART.gap / 2) break; since = Math.max(0, e - 6); }
    while (since < k && p.kwh[since] !== null && (rel(since, since, 1)?.[i] ?? 0) > 1 - PART.gap / 2) since++;
    return [{ name: p.name, ratio: Math.max(0, now[i]!), since, dead: now[i]! < 0.03 }];
  });
}
