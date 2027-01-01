"use client";
import { useMemo, useState } from "react";
import { openFile } from "@/engine/read/open";
import { whenOf } from "@/engine/read/output";
import { iso } from "@/engine/days";
import { csvRows } from "@/engine/read/sheet";
import { spot, zip5 } from "@/product/spot";
import { plural } from "@/product/words";
import { Field } from "./form";
import { send } from "./send";
import { FindSpot } from "./system-form";

const COLUMNS = [["name", "Name"], ["zip", "ZIP code"], ["kw", "Panel size, kW"], ["w", "Panel size, W"], ["place", "Address or town"], ["tilt", "Tilt"], ["azimuth", "Direction"], ["installed", "Installed on"], ["equipment", "Equipment"], ["lat", "Latitude"], ["lon", "Longitude"], ["spot", "Latitude and longitude"], ["rate", "Value of a kWh"], ["note", "Notes"]] as const;
type Key = (typeof COLUMNS)[number][0] | "";
const of = (h: string): Key => { const t = h.toLowerCase(); return /zip|postal/.test(t) ? "zip" : /lat.*lon|coordinate|\bgps\b/.test(t) ? "spot" : /\bkw|size|capacity/.test(t) ? "kw" : /watt|\bw\b/.test(t) ? "w" : /tilt|pitch|slope/.test(t) ? "tilt" : /azimuth|direction|orient/.test(t) ? "azimuth" : /install|commission|pto|date/.test(t) ? "installed" : /^lat/.test(t) ? "lat" : /^lon|^lng/.test(t) ? "lon" : /rate|value|\$/.test(t) ? "rate" : /inverter|equip|make|model/.test(t) ? "equipment" : /address|city|town|place|street/.test(t) ? "place" : /note|comment/.test(t) ? "note" : /name|customer|site|system|job|owner/.test(t) ? "name" : ""; };
const SOUTH: Record<string, number> = { n: 0, ne: 45, e: 90, se: 135, s: 180, sw: 225, w: 270, nw: 315 };

const at = (text: string) => { try { return spot(text); } catch { return null; } };

/** A list of systems from a spreadsheet, read here in the browser and shown before it is saved. `zips`: this server knows where ZIP codes are. `known`: ZIP codes of systems that are already here. */
export function SystemsImport({ zips, known }: { zips: boolean; known: string[] }) {
  const [rows, setRows] = useState<string[][]>([]), [cols, setCols] = useState<Key[]>([]), [paste, setPaste] = useState(""), [places, setPlaces] = useState<Record<string, string>>({}), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const start = (r: string[][]) => { const list = r.filter((x) => x.some((c) => c.trim())); if (list.length < 2) { setError("There should be a row of headings and at least one system."); return; } const seen = new Set<Key>(); setError(""); setRows(list); setCols(list[0]!.map((h) => { const k = of(h); if (!k || seen.has(k)) return ""; seen.add(k); return k; })); };
  const got = useMemo(() => rows.slice(1).map((r, i) => {
    const g = (k: Key) => { const c = cols.indexOf(k); return c < 0 ? "" : (r[c] ?? "").trim(); }, n = (k: Key) => { const t = g(k).replace(/[$,°\s]|kw$|w$/gi, ""); return t && !Number.isNaN(Number(t)) ? Number(t) : null; }, wrong: string[] = [];
    const kw = n("kw") ?? (n("w") === null ? null : n("w")! / 1000), when = g("installed") ? whenOf(g("installed")) : null, zip = g("zip") ? g("zip").replace(/^(\d{4})$/, "0$1") : "", pair = at(g("spot")), lat = pair?.lat ?? n("lat"), lon = pair?.lon ?? n("lon");
    if (!g("name")) wrong.push("no name"); if (!kw) wrong.push("no panel size"); if (g("spot") && !pair) wrong.push(`"${g("spot")}" is not a latitude and longitude`); else if (!zip && (lat === null || lon === null)) wrong.push("no ZIP code, and no latitude and longitude"); if (g("installed") && !when) wrong.push(`"${g("installed")}" is not a date`);
    return { row: i + 2, wrong, s: { name: g("name"), zip, place: g("place"), kw: kw ?? 0, tilt: n("tilt"), azimuth: n("azimuth") ?? SOUTH[g("azimuth").toLowerCase()] ?? null, installed: when ? iso(when.day) : null, equipment: g("equipment"), lat, lon, rate: n("rate") === null ? null : Math.round(n("rate")! * 1000), note: g("note") } };
  }), [rows, cols]);
  // Each ZIP code that nobody has placed yet is asked for once.
  const has = (g: (typeof got)[number]) => g.s.lat !== null && g.s.lon !== null, placed = new Set([...known, ...got.filter((g) => g.s.zip && has(g)).map((g) => zip5(g.s.zip))]);
  const ask = zips ? [] : [...new Set(got.filter((g) => !g.wrong.length && !has(g) && !placed.has(zip5(g.s.zip))).map((g) => zip5(g.s.zip)))];
  const good = got.filter((g) => !g.wrong.length && (!ask.includes(zip5(g.s.zip)) || has(g) || at(places[zip5(g.s.zip)] ?? ""))).map((g) => (has(g) || !ask.includes(zip5(g.s.zip)) ? g : { ...g, s: { ...g.s, ...at(places[zip5(g.s.zip)]!) } })), bad = got.filter((g) => g.wrong.length);
  return (
    <>
      <Field label="Your list" name="file" type="file" accept=".csv,.txt,.xlsx" required={false} hint="CSV or Excel (.xlsx), with a row of headings." onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; try { start(openFile(new Uint8Array(await f.arrayBuffer()), f.name)[0]?.rows ?? []); } catch (x) { setError((x as Error).message); } }} />
      <details open><summary>Or paste rows from a spreadsheet</summary><p data-part="field"><label htmlFor="paste">Rows with their headings</label><textarea id="paste" rows={6} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={"Name, ZIP code, kW, Tilt, Direction\nMiller, 67846, 7.6, 22, S"} /></p><button type="button" className="quiet" onClick={() => start(csvRows(paste))}>Read these rows</button></details>
      <p role="alert">{error}</p>
      {rows.length > 0 && <section className="sheet" aria-labelledby="check"><h2 id="check">Check the columns</h2>
        <div className="scroll chooser" tabIndex={0} role="region" aria-label="Your list as read"><table><thead><tr>{rows[0]!.map((h, i) => <th key={i} scope="col"><select aria-label={`Column ${i + 1}, headed ${h}`} value={cols[i]} onChange={(e) => setCols(cols.map((c, j) => (j === i ? (e.target.value as Key) : c === e.target.value ? "" : c)))}><option value="">Leave out</option>{COLUMNS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></th>)}</tr></thead><tbody>{rows.slice(0, 6).map((r, i) => <tr key={i} className={i ? undefined : "was-head"}>{rows[0]!.map((_, j) => <td key={j}>{r[j]}</td>)}</tr>)}</tbody></table></div>
        {bad.length > 0 && <details open><summary>{plural(bad.length, "row")} can&apos;t be added yet</summary><ul>{bad.slice(0, 12).map((b) => <li key={b.row}>Row {b.row}: {b.wrong.join(", ")}.</li>)}</ul></details>}
        {ask.length > 0 && <fieldset><legend><b>Where are these ZIP codes?</b></legend><p>Latitude and longitude of any house there, such as 38.6, -100.9. All systems with that ZIP code get the same place.</p><div className="fields">{ask.map((z) => <Field key={z} label={`ZIP code ${z}`} name={`at-${z}`} required={false} maxLength={60} value={places[z] ?? ""} hint={places[z]?.trim() && !at(places[z]) ? "Two figures with a comma, such as 38.6, -100.9." : plural(got.filter((g) => !g.wrong.length && !has(g) && zip5(g.s.zip) === z).length, "system")} onChange={(e) => setPlaces({ ...places, [z]: e.target.value })} />)}</div><FindSpot /></fieldset>}
        {good.length + bad.length < got.length && <p>{plural(got.length - good.length - bad.length, "system")} still without a place.</p>}
        <button type="button" disabled={!good.length || busy} onClick={async () => { setBusy(true); setError(""); try { await send("/api/systems", { systems: good.map((g) => g.s) }); window.location.assign("/app/systems"); } catch (e) { setError((e as Error).message); setBusy(false); } }}>{busy ? "Adding" : `Add ${plural(good.length, "system")}`}</button>
      </section>}
    </>
  );
}
