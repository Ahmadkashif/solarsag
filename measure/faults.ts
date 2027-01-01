/** Made-up faults put into real records. `k` counts days from the start of the fault. Deterministic. */
export type Fault = { kind: "on and off" | "stop" | "part" | "capped" | "shade" | "dirt" | "ageing" | "no data"; size: number; days: number; apply: (made: number, peakShare: number, k: number, yearDay: number) => number;
  /** What the same fault does to the day's highest power, given as a share of a clear day's usual peak. */
  peak: (peak: number, share: number, k: number) => number };
const F = (kind: Fault["kind"], size: number, days: number, apply: Fault["apply"], peak: Fault["peak"]): Fault => ({ kind, size, days, apply, peak });
export const FAULTS: Fault[] = [
  F("stop", 1, 180, () => 0, () => 0),
  ...[0.1, 0.2, 0.33, 0.5].map((s) => F("part", s, 180, (y) => y * (1 - s), (p) => p * (1 - s))),
  // Output can't pass a set share of a clear day. Dull days are untouched.
  ...[0.3, 0.5].map((s) => F("capped", s, 180, (y, c) => y * Math.min(1, (1 - s) / Math.max(c, 0.01)), (p, c) => p * Math.min(1, (1 - s) / Math.max(c, 0.01)))),
  // Direct sun is blocked for part of the day, so the best moment stays as it was; light from the whole sky is not. It grows over 60 days.
  ...[0.2, 0.4].map((s) => F("shade", s, 180, (y, c, k) => y * (1 - s * Math.min(1, k / 60) * Math.min(1, Math.max(0, (c - 0.2) / 0.6))), (p) => p)),
  // Builds up evenly to its full size in 120 days.
  ...[0.1, 0.2].map((s) => F("dirt", s, 180, (y, _c, k) => y * (1 - s * Math.min(1, k / 120)), (p, _c, k) => p * (1 - s * Math.min(1, k / 120)))),
  ...[0.03, 0.08].map((s) => F("ageing", s, 730, (y, _c, k) => y * (1 - s * k / 365), (p, _c, k) => p * (1 - s * k / 365))),
  // Three days nearly dead, then some good days, in turns.
  F("on and off", 0.88, 180, (y, _c, k) => (Math.floor(k / 3) % 5 < 2 ? y * 0.12 : y), (p, _c, k) => (Math.floor(k / 3) % 5 < 2 ? p * 0.12 : p)),
  F("no data", 0, 30, (y, _c, k) => (k < 30 ? NaN : y), (p, _c, k) => (k < 30 ? NaN : p)),
];
