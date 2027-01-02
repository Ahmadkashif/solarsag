import type { Basis } from "../engine/expect.ts";
import type { Reason } from "../engine/reason.ts";

export const nice = (d: string | null | undefined) => (d ? new Date(`${d.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" }) : "");
export const brief = (d: string) => new Date(`${d.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" });
export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
export const pct = (part: number) => `${Math.round(part * 100)}%`;
/** Two figures that mean something, the rest are zeros: 1,234 becomes 1,200. */
export const rough = (x: number) => { if (x < 1) return 0; const p = 10 ** Math.max(0, Math.floor(Math.log10(x)) - 1); return Math.round(x / p) * p; };
const span = (lo: number, hi: number, put: (x: number) => string) => { const a = rough(lo), b = rough(hi); return b === 0 ? put(0) : a === 0 ? `up to ${put(b)}` : a === b ? `about ${put(b)}` : `${put(a)} to ${put(b)}`; };
export type Range = { low: number; high: number };
/** Always a range. */
export const kwh = (r: Range) => `${span(r.low, r.high, (x) => x.toLocaleString("en-US"))} kWh`;
export const money = (r: Range) => span(r.low, r.high, (x) => `$${x.toLocaleString("en-US")}`);

export const BASIS: Record<Basis, { short: string; long: string }> = {
  many: { short: "3 or more neighbors", long: "Compared with at least three of your own systems within 25 miles. This is the best case." },
  two: { short: "1 or 2 neighbors", long: "Compared with only one or two of your own systems within 25 miles. A fault on a neighbor can hide a small drop here." },
  alone: { short: "only itself", long: "No neighbors within 25 miles, so it is compared with its own best days. Small and slow drops take longer to see, and the start date is less exact." },
};

/** What a shape of drop often means, and what to look at. Written for a trained person on site, never for a homeowner. */
export const REASONS: Record<Reason | "inverter" | "no output" | "size", { name: string; looks: string; check: string[] }> = {
  stopped: { name: "The whole system stopped", looks: "It went from normal to almost nothing.", check: ["Read the inverter's screen and event log. Write down any code before you reset anything.", "Check the AC breaker, the disconnect and the meter side.", "Ask the owner about work on the house, a new electric panel or a power cut around that day."] },
  "no output": { name: "No production or no data", looks: "The export shows nothing. It can't tell a dead system from a broken upload.", check: ["Check the connection first: gateway power, Wi-Fi or cell signal, and whether the portal shows it online.", "Ask the owner to read the energy meter or the inverter's lifetime figure on two days.", "If it is really off, check the AC breaker, the disconnect and the inverter's event log."] },
  part: { name: "Part of the array is out", looks: "It lost about the same share on bright and on dull days, from one day to the next.", check: ["Compare the strings or microinverters with each other in the maker's portal.", "Look for a tripped rapid shutdown, a blown string fuse or a failed microinverter.", "Measure each string's voltage and current and write them down."] },
  capped: { name: "Output hits a ceiling", looks: "Dull days are fine. On bright days it stops at a lower peak than before.", check: ["Look for heat: a blocked fan, dust in the fins or a new cover near the inverter.", "Check for a new export limit or a changed grid profile.", "Check the event log for grid voltage that is too high."] },
  "on and off": { name: "It comes and goes", looks: "Some days are normal and some give little.", check: ["Read the event log for repeated starts, grid faults or ground faults.", "Check connectors and terminals. Faults that come with rain often sit there.", "Compare the bad days with wet days."] },
  shade: { name: "Something new casts shade", looks: "It loses most on bright days, but its best moment is as high as before.", check: ["Take a photo from the array toward the south, east and west.", "Ask about trees, a new chimney, a satellite dish or a building next door.", "Compare the morning and the afternoon in the maker's portal."] },
  slow: { name: "A slow slide", looks: "It lost a little more each week.", check: ["Look for dirt, pollen, leaves, bird nests or lichen along the lower edges.", "Look for a tree that has grown.", "If the glass is clean, measure a string and compare it with the label."] },
  unclear: { name: "Not clear from the record", looks: "It gives less than it should, but the pattern fits no usual fault well.", check: ["Compare the strings or microinverters with each other in the maker's portal.", "Check for dirt and new shade.", "Read the event log around the day it began."] },
  size: { name: "A part that never worked, or a wrong size in the record", looks: "It has given too little for its size since its first figures, so its own past can't show a drop.", check: ["Compare the size entered here with the number of panels and their label.", "Check the direction and tilt, and shade that was there from the first day.", "Look for a string or an inverter that was never connected or never switched on.", "Check that the export covers the whole roof, and not one of two inverters."] },
  inverter: { name: "One inverter or string gives less than its share", looks: "The other parts of the same roof carried on as before.", check: ["Start at the part named here. Compare its voltage and current with the others.", "Look for a tripped breaker or a blown fuse on that part.", "Read its event log and its serial number."] },
};

/** What a person can write down after a visit. */
export const CAUSES = ["Inverter failed or off", "String or microinverter out", "Breaker, fuse or disconnect", "Wiring or connector", "Panel damaged", "Shade", "Dirt", "Limit or setting changed", "Only the monitoring was down", "Nothing wrong found", "Something else"] as const;
/** From November to March a low roof is often a white one. The figures are from the test on held-back records, docs/MEASUREMENTS.md. */
export const maybeSnow = (since: string | null) => !!since && [11, 12, 1, 2, 3].includes(Number(since.slice(5, 7)));
