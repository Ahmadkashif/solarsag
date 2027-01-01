export const sum = (a: readonly number[]) => a.reduce((s, x) => s + x, 0);
export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
export function quantile(a: readonly number[], q: number): number {
  if (!a.length) return NaN;
  const s = [...a].sort((x, y) => x - y), p = (s.length - 1) * q, i = Math.floor(p);
  return s[i]! + (s[Math.min(i + 1, s.length - 1)]! - s[i]!) * (p - i);
}
export const median = (a: readonly number[]) => quantile(a, 0.5);
/** Spread that a few wild days can't move. Equals the standard deviation for ordinary scatter. */
export function spread(a: readonly number[]): number { const m = median(a); return 1.4826 * median(a.map((x) => Math.abs(x - m))); }
export const mean = (a: readonly number[]) => (a.length ? sum(a) / a.length : NaN);
