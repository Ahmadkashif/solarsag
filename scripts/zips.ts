// Optional, once for each server: lets people place a system by its ZIP code alone. Writes to the data folder, never into this project.
// `npm run zips` fetches one file from the US Census Bureau. `npm run zips -- file.zip` reads a copy you saved yourself.
import { readFileSync } from "node:fs";
import { keepZips } from "../src/product/zips.ts";

const PAGE = "https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.html", FILE = "https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2026_Gazetteer/2026_Gaz_zcta_national.zip";
const given = process.argv[2];
try {
  let bytes: Uint8Array;
  if (given) bytes = readFileSync(given);
  else {
    const r = await fetch(FILE, { signal: AbortSignal.timeout(120_000) }); if (!r.ok) throw new Error(`The Census Bureau's website answered ${r.status}.`);
    bytes = new Uint8Array(await r.arrayBuffer());
  }
  console.log(`${keepZips(bytes).toLocaleString("en-US")} ZIP code areas are in the data folder. The app uses them from now on.`);
} catch (e) {
  console.error(`${(e as Error).message}\nNothing changed, and the app works without this file. To do it by hand, save the national file for ZIP Code tabulation areas from\n${PAGE}\nand run: npm run zips -- the-file.zip`);
  process.exitCode = 1;
}
