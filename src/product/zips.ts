import { existsSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { unzipSync } from "fflate";
import { env } from "../server/env.ts";
import { zip5 } from "./spot.ts";

// An optional table of the middle of each ZIP code area. It is not part of this product: `npm run zips` puts it in the data folder.
// Without it people give latitude and longitude, once for each ZIP code.
const path = () => join(/* turbopackIgnore: true */ env.dataDir, "zip-places.csv");
type Place = { lat: number; lon: number };
let kept: { at: number; of: string; map: Map<string, Place> } | undefined;
function table(): Map<string, Place> | null {
  const file = path(); if (!existsSync(file)) return null;
  const at = statSync(file).mtimeMs;
  if (kept?.at !== at || kept.of !== file) kept = { at, of: file, map: new Map(readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => { const [zip, lat, lon] = l.split(","); return [zip!, { lat: +lat!, lon: +lon! }]; })) };
  return kept.map;
}
export const zipsKnown = () => table() !== null;
/** The middle of a ZIP code area. Close enough to know the sun and the neighbors. */
export const zipPlace = (zip: string): Place | null => table()?.get(zip5(zip)) ?? null;

/** Reads the Census Bureau's gazetteer of ZIP code areas, zipped or not, and keeps the points to a hundredth of a degree. Returns how many. */
export function keepZips(bytes: Uint8Array): number {
  let text = bytes;
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) { const inside = Object.values(unzipSync(bytes, { filter: (f) => /\.txt$/i.test(f.name) && f.originalSize < 50_000_000 })); if (!inside.length) throw new Error("There is no .txt file in that zip."); text = inside[0]!; }
  const lines = new TextDecoder().decode(text).split(/\r?\n/).filter((l) => l.trim()), by = lines[0]?.includes("|") ? "|" : "\t", head = (lines[0] ?? "").split(by).map((h) => h.trim()), at = ["GEOID", "INTPTLAT", "INTPTLONG"].map((h) => head.indexOf(h));
  if (at.includes(-1)) throw new Error("This is not the gazetteer of ZIP code areas. It should have the columns GEOID, INTPTLAT and INTPTLONG.");
  const out = lines.slice(1).flatMap((l) => { const c = l.split(by), [zip, lat, lon] = at.map((i) => (c[i] ?? "").trim()); return /^\d{5}$/.test(zip!) && lat && lon && Number.isFinite(+lat) && Number.isFinite(+lon) ? [`${zip},${(+lat).toFixed(2)},${(+lon).toFixed(2)}`] : []; });
  if (!out.length) throw new Error("There is no ZIP code in that file.");
  writeFileSync(`${path()}.new`, out.join("\n")); renameSync(`${path()}.new`, path());
  return out.length;
}
