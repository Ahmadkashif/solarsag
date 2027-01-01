import raw from "./results.json";
export type Row = { n: number; found: number; year: number[]; days: number; late: number; reason: number; either: number; off: number; held: number; other: number };
export type View = { systems: number; years: number; never: number; flags: Record<"low" | "silent" | "area" | "year80" | "year70" | "year60", number>; faults: Record<string, Row> };
/** What the test on public records gave. Made by measure/results.ts. */
export const R = raw as unknown as { side: string; views: Record<"all" | "two" | "none", View> };
export const FAULT: Record<string, string> = { "stop 1": "Full stop", "part 0.1": "10% of the array out", "part 0.2": "20% of the array out", "part 0.33": "A third of the array out", "part 0.5": "Half of the array out", "capped 0.3": "Capped 30% below a clear day", "capped 0.5": "Capped 50% below a clear day", "shade 0.2": "New shade, 20% of direct sun", "shade 0.4": "New shade, 40% of direct sun", "dirt 0.1": "Dirt, 10% after four months", "dirt 0.2": "Dirt, 20% after four months", "ageing 0.03": "Loses 3% a year", "ageing 0.08": "Loses 8% a year", "on and off 0.88": "Comes and goes" };
