/** Days are plain numbers inside the engine (days since 1970) and ISO text outside. */
export const num = (iso: string): number => Math.round(Date.parse(`${iso}T00:00:00Z`) / 864e5);
export const iso = (n: number): string => new Date(n * 864e5).toISOString().slice(0, 10);
/** 0 for 1 January. 29 February shares a place with 1 March, so every year has 365 places. */
export function yearDay(n: number): number {
  const d = new Date(n * 864e5), y = d.getUTCFullYear(), k = n - Math.round(Date.UTC(y, 0, 1) / 864e5);
  return k > 58 && (y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)) ? k - 1 : k;
}
