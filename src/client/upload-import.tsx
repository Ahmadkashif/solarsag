"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { iso } from "@/engine/days";
import { openFile, type Sheet } from "@/engine/read/open";
import { guess, type Holds, type Layout, plainName, type Scale, take } from "@/engine/read/output";
import { nice, plural } from "@/product/words";
import { Pick } from "./bits";
import { Field } from "./form";
import { send } from "./send";

const HOLDS: [Holds, string][] = [["skip", "Leave out"], ["day", "Date"], ["name", "System name"], ["part", "Inverter or string"], ["energy", "Energy made"], ["total", "Lifetime meter"], ["power", "Power"], ["peak", "Highest power"]];
type Site = { id: string; name: string };
export type Known = { plain: string; site: string; part: string };
type Choice = { site: string; as: string };
const keyOf = (label: string, part: string) => `${plainName(label)}|${plainName(part)}`;

/** The system a heading speaks of: as chosen last time, or the one whose name is in it. */
function match(label: string, part: string, sites: Site[], known: Known[], only: boolean): Choice {
  const k = known.find((x) => x.plain === keyOf(label, part)); if (k) return { site: k.site, as: k.part };
  const l = ` ${plainName(label)} `, hit = sites.filter((s) => l.includes(` ${plainName(s.name)} `)).sort((a, b) => b.name.length - a.name.length)[0] ?? sites.find((s) => plainName(label).length > 3 && ` ${plainName(s.name)} `.includes(l));
  const rest = hit ? ((i) => (i < 0 ? label : label.slice(0, i) + label.slice(i + hit.name.length)))(label.toLowerCase().indexOf(hit.name.toLowerCase())).replace(/^[\s:,/-]+|[\s:,/-]+$/g, "") : "";
  return hit ? { site: hit.id, as: part || (rest ? rest[0]!.toUpperCase() + rest.slice(1) : "") } : only && sites.length === 1 ? { site: sites[0]!.id, as: part } : { site: "", as: part };
}

/** Reads the file here in the browser, so that the columns and names can be put right before anything is sent. */
export function UploadImport({ sites, known }: { sites: Site[]; known: Known[] }) {
  const [file, setFile] = useState<File | null>(null), [sheets, setSheets] = useState<Sheet[]>([]), [at, setAt] = useState(0), [g, setG] = useState<Layout | null>(null), [picks, setPicks] = useState<Record<string, Choice>>({}), [error, setError] = useState(""), [busy, setBusy] = useState(false), [paste, setPaste] = useState("");
  const rows = sheets[at]?.rows ?? [], open = async (f: File) => { setError(""); try { const all = openFile(new Uint8Array(await f.arrayBuffer()), f.name); if (!all.length) throw new Error("There is nothing in this file."); setFile(f); setSheets(all); setAt(0); setG(guess(all[0]!.rows)); setPicks({}); } catch (e) { setFile(null); setSheets([]); setG(null); setError((e as Error).message); } };
  const has = (h: Holds) => g?.columns.some((c) => c.holds === h), ok = !!g && has("day") && (has("energy") || has("total") || has("power"));
  const got = useMemo(() => (ok && g ? take(rows, g, (file?.name ?? "").replace(/\.\w+$/, "")) : null), [ok, g, rows, file]);
  const taken = got?.taken ?? [], list = taken.map((t) => ({ t, id: `${t.label}|${t.part}`, c: picks[`${t.label}|${t.part}`] ?? match(t.label, t.part, sites, known, taken.length === 1) })), used = list.filter((x) => x.c.site), days = used.reduce((n, { t }) => n + [...t.days.values()].filter((d) => d.kwh !== null).length, 0), blank = used.reduce((n, { t }) => n + [...t.days.values()].filter((d) => d.kwh === null).length, 0);
  const twice = used.find((a, i) => used.some((b, j) => j < i && a.c.site === b.c.site && plainName(a.c.as) === plainName(b.c.as)));
  const setCol = (i: number, v: Partial<Layout["columns"][number]>) => setG({ ...g!, columns: g!.columns.map((c, j) => (j === i ? { ...c, ...v } : v.holds && ["day", "name", "part"].includes(v.holds) && c.holds === v.holds ? { ...c, holds: "skip" } : c)) });
  const near = g ? rows.slice(Math.max(0, g.head), Math.max(0, g.head) + 5) : [];
  async function save() {
    setBusy(true); setError("");
    try { const f = new FormData(); f.set("file", file!); f.set("about", JSON.stringify({ sheet: sheets.length > 1 ? sheets[at]!.name : "", layout: g, map: used.map(({ t, c }) => ({ label: t.label, part: t.part, site: c.site, as: c.as })) })); await send("/api/uploads", f); window.location.assign("/app/uploads?added=1"); } catch (e) { setError((e as Error).message); setBusy(false); }
  }
  return (
    <>
      <div className="split even">
        <div>
          <Field label="The export" name="file" type="file" accept=".csv,.txt,.xlsx,.zip" required={false} onChange={(e) => { const f = e.target.files?.[0]; if (f) void open(f); }} hint="CSV, Excel (.xlsx) or a zip of them, up to 15 MB." />
          <details><summary>Paste rows instead</summary><p data-part="field"><label htmlFor="paste">Rows with their headings</label><textarea id="paste" rows={5} value={paste} onChange={(e) => setPaste(e.target.value)} /></p><button type="button" className="quiet" onClick={() => void open(new File([paste], `Pasted rows ${paste.length}.csv`))}>Read these rows</button></details>
        </div>
        <div><h2>What to export</h2><p>Energy by day, for as far back as the portal goes. Two years or more is best: normal is learned from the same time of year. One file may hold one system or all of them.</p><p>Next month, export the last 30 days or more. Days may overlap; the later file counts.</p></div>
      </div>
      <p role="alert">{error}</p>
      {g && rows.length > 0 && <section className="sheet" aria-labelledby="check">
        <h2 id="check">Check how we read it</h2>
        <div className="fields">
          {sheets.length > 1 && <Pick label="Which file in the zip?" value={String(at)} set={(v) => { setAt(+v); setG(guess(sheets[+v]!.rows)); setPicks({}); }}>{sheets.map((s, i) => <option key={i} value={i}>{s.name}</option>)}</Pick>}
          <Pick label="Dates such as 3/4 are written" value={g.order} set={(v) => setG({ ...g, order: v as "mdy" })}><option value="mdy">month, then day</option><option value="dmy">day, then month</option></Pick>
        </div>
        <div className="scroll chooser" tabIndex={0} role="region" aria-label="Columns as read"><table>
          <thead><tr>{g.columns.slice(0, 60).map((c, i) => <th key={i} scope="col"><select aria-label={`Column ${i + 1}${near[0]?.[i] ? `, headed ${near[0]![i]}` : ""}`} value={c.holds} onChange={(e) => setCol(i, { holds: e.target.value as Holds })}>{HOLDS.map(([h, t]) => <option key={h} value={h}>{t}</option>)}</select>{["energy", "total", "power", "peak"].includes(c.holds) && <select aria-label={`Unit of column ${i + 1}`} value={c.scale} onChange={(e) => setCol(i, { scale: e.target.value as Scale })}>{(c.holds === "power" || c.holds === "peak" ? ["W", "kW"] : ["Wh", "kWh", "MWh"]).map((u) => <option key={u}>{u}</option>)}</select>}</th>)}</tr></thead>
          <tbody>{near.map((r, n) => <tr key={n} className={n === 0 && g.head >= 0 ? "was-head" : undefined}>{g.columns.slice(0, 60).map((_, i) => <td key={i}>{r[i]}</td>)}</tr>)}</tbody>
        </table></div>
        {g.columns.length > 60 && <p>The first 60 of {g.columns.length} columns are shown.</p>}
        <p className="row"><button type="button" className="quiet" disabled={g.head <= 0} onClick={() => setG({ ...g, head: g.head - 1 })}>Headings are one row higher</button><button type="button" className="quiet" disabled={g.head >= rows.length - 2} onClick={() => setG({ ...g, head: g.head + 1 })}>One row lower</button></p>
        {!ok && <p className="note" role="status">Choose the column with the date, and at least one with energy or power.</p>}
        {ok && list.length > 0 && <>
          <h3>Which system is it?</h3>
          <ul className="match">{list.slice(0, 400).map(({ t, id, c }) => <li key={id}><b>{t.label || t.part || "This file"}{t.label && t.part ? `, ${t.part}` : ""}</b>
            <select aria-label={`System for ${t.label || "this file"}${t.part ? `, ${t.part}` : ""}`} value={c.site} onChange={(e) => setPicks({ ...picks, [id]: { ...c, site: e.target.value } })}><option value="">Leave out</option>{sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
            <input aria-label={`Name of the inverter or string, for ${t.label || "this file"}${t.part ? `, ${t.part}` : ""}`} placeholder="Whole system" maxLength={80} value={c.as} onChange={(e) => setPicks({ ...picks, [id]: { ...c, as: e.target.value } })} /></li>)}</ul>
          <p><small>Is a system missing? <Link href="/app/systems">Add it first</Link>. Leave the last box empty when the figures are for the whole system.</small></p>
        </>}
        {twice && <p className="note" role="status">Two entries are set to {sites.find((s) => s.id === twice.c.site)?.name}{twice.c.as && `, ${twice.c.as}`}. If they are its inverters or strings, give each a name.</p>}
        {got && used.length > 0 && !twice && <p className="note good" role="status">{plural(days, "daily figure")} for {plural(new Set(used.map((u) => u.c.site)).size, "system")}, {nice(iso(got.from))} to {nice(iso(got.to))}.{blank > 0 && ` ${plural(blank, "daily figure")} missing, which is not the same as zero.`}{got.step !== null && ` Rows are ${got.step} minutes apart and are added up to days.`}</p>}
        {got && got.wrong.length > 0 && <details><summary>{plural(got.wrong.length, "row")} left out</summary><ul>{got.wrong.slice(0, 10).map((w, i) => <li key={i}>Row {w.row}: {w.why}</li>)}{got.wrong.length > 10 && <li>And {got.wrong.length - 10} more.</li>}</ul></details>}
        <button type="button" disabled={!ok || !days || !!twice || busy} onClick={save}>{busy ? "Adding" : "Add this export"}</button>
      </section>}
    </>
  );
}
