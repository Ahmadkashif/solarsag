import type { Metadata } from "next";
import Link from "next/link";
import { type JobRow, jobs, sites } from "@/product/records";
import type { Seen } from "@/product/fleet";
import { nice, plural, REASONS } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { today } from "@/server/zone";

export const metadata: Metadata = { title: "Visits" };
/** Which written causes bear out a guess. */
const FITS: Record<string, string[]> = { stopped: ["Inverter failed or off", "Breaker, fuse or disconnect", "Wiring or connector"], "no output": ["Inverter failed or off", "Breaker, fuse or disconnect", "Only the monitoring was down", "Wiring or connector"], part: ["String or microinverter out", "Breaker, fuse or disconnect", "Wiring or connector", "Panel damaged"], capped: ["Limit or setting changed", "Inverter failed or off"], "on and off": ["Wiring or connector", "Inverter failed or off"], shade: ["Shade"], slow: ["Dirt", "Shade", "Panel damaged"], inverter: ["Inverter failed or off", "String or microinverter out", "Breaker, fuse or disconnect", "Wiring or connector"] };

export default async function Page() {
  const ws = await pageWorkspace(), all = jobs(ws), names = new Map(sites(ws).map((s) => [s.id, s])), now = today(ws), open = all.filter((j) => j.state === "visit").sort((a, b) => a.visit_on!.localeCompare(b.visit_on!)), done = all.filter((j) => j.state === "done"), days = [...new Set(open.map((j) => j.visit_on!))];
  const told = done.filter((j) => { const r = (JSON.parse(j.seen) as Seen).reason; return r && r !== "unclear"; }), right = told.filter((j) => FITS[(JSON.parse(j.seen) as Seen).reason!]?.includes(j.cause)).length, none = done.filter((j) => j.cause === "Nothing wrong found").length;
  const line = (j: JobRow) => { const s = names.get(j.site_id), seen = JSON.parse(j.seen) as Seen; return <li key={j.id}><div><Link href={`/app/visits/${j.id}`}>{s?.name}</Link><p>{[s?.place, s?.zip].filter(Boolean).join(", ")}</p><small>{j.state === "done" ? j.cause : seen.reason ? REASONS[seen.reason].name : ""}</small></div>{j.visitor && <span>{j.visitor}</span>}</li>; };
  return (
    <>
      <h1>Visits</h1>
      {!open.length && <p>No visit is planned. Open a system in the <Link href="/app">fleet</Link> to plan one.</p>}
      {days.map((d) => <section key={d} className="sheet" aria-labelledby={`d${d}`}><h2 id={`d${d}`}>{d < now ? `${nice(d)}, not written up yet` : nice(d)}</h2><ul className="quiet-list">{open.filter((j) => j.visit_on === d).map(line)}</ul></section>)}
      {done.length > 0 && <section aria-labelledby="done"><h2 id="done">Written up</h2>{told.length > 0 && <p>Our guess fitted what you found on {right} of {plural(told.length, "visit")}. {none ? `On ${none}, nothing was wrong.` : ""}</p>}<ul className="quiet-list">{done.map(line)}</ul></section>}
    </>
  );
}
