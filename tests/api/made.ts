import { iso, num } from "@/engine/days";
import { guess, take } from "@/engine/read/output";
import { csvRows } from "@/engine/read/sheet";
import { clearDay } from "@/engine/sun";
import { dayOf } from "@/server/zone";
import type { Person } from "./helpers";

export const end = num(dayOf({ id: "" }, Date.now())) - 1;
type Bend = (y: number, back: number) => number | null;
/** A made-up export: one column for each house, a row for each day. The houses share their weather. */
export function exportOf(houses: Record<string, Bend>, days = 1100, last = end) {
  const names = Object.keys(houses), rows = [["Date", ...names.map((n) => `${n} (kWh)`)].join(",")];
  for (let d = last - days + 1; d <= last; d++) { const sky = 0.55 + 0.45 * Math.abs(Math.sin(d * 12.9898)), y = clearDay({ lat: 37.9, tilt: 20, azimuth: 180 }, d) * 6 * 0.77 * sky; rows.push([iso(d), ...names.map((n, i) => { const v = houses[n]!(y * (1 + 0.03 * Math.sin(d * 7.7 + i)), last - d); return v === null ? "" : v.toFixed(1); })].join(",")); }
  return rows.join("\n");
}
export const add = async (p: Person, ...names: string[]) => (await p.ok("POST", "/api/systems", { systems: names.map((name) => ({ name, lat: 37.9, lon: -100.9, kw: 6, tilt: 20, azimuth: 180 })) })).systems as { id: string; name: string }[];
/** What the upload page sends: the file, the columns it guessed, and which system each name is. */
export function sending(text: string, systems: { id: string; name: string }[], name = "export.csv") {
  const rows = csvRows(text), layout = guess(rows), { taken } = take(rows, layout, name.replace(/\.\w+$/, "")), f = new FormData();
  const map = taken.flatMap((t) => { const s = systems.find((x) => t.label.startsWith(x.name)); return s ? [{ label: t.label, part: t.part, site: s.id, as: t.part || t.label.slice(s.name.length).replace(/^[\s,]+/, "") }] : []; });
  f.set("file", new File([text], name, { type: "text/csv" })); f.set("about", JSON.stringify({ layout, map })); return f;
}
export const same: Bend = (y) => y;
export const after = (days: number, to: number | null): Bend => (y, back) => (back < days ? (to === null ? null : y * to) : y);
/** Four houses in one town; the first is the one that something happens to. */
export async function town(p: Person, bend: Bend, days = 1100) {
  const list = await add(p, "Elm", "Fir", "Ash", "Oak"); const { upload } = await p.ok("POST", "/api/uploads", sending(exportOf({ Elm: bend, Fir: same, Ash: same, Oak: same }, days), list));
  return { list, elm: list[0]!.id, upload: upload.id as string };
}
export const stand = async (p: Person, id: string) => (await p.ok("GET", `/api/systems/${id}`)).standing;
