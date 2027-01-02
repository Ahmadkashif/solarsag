import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Act, Remove } from "@/client/bits";
import { Print } from "@/client/print";
import { ClaimForm } from "@/client/visit-forms";
import type { ClaimFacts } from "@/product/fleet";
import { claimRemoval, versionsOf } from "@/product/finished";
import type { ClaimRow, JobRow } from "@/product/records";
import { timeOf } from "@/product/clock";
import { kwh, nice, pct, plural } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { dayOf } from "@/server/zone";

export const metadata: Metadata = { title: "Warranty claim" };
const HOW = { many: "at least three other systems within 25 miles", two: "one or two other systems within 25 miles", alone: "the system's own best days, as there is no other system within 25 miles" };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ version?: string }> }) {
  const ws = await pageWorkspace(), now = ws.data.find<ClaimRow>("claim", (await params).id), { version } = await searchParams; if (!now) notFound();
  // An earlier finished version is shown as it was. Its measured facts are those of the claim.
  const versions = versionsOf(ws.data, now.id), old = version ? versions.find((v) => v.id === version) : undefined; if (version && !old) notFound();
  const c: ClaimRow = old ? { ...now, addressed: old.addressed, part: old.part, serial: old.serial, cause: old.cause, ask: old.ask, dated: old.dated, photos: old.photos, final_by: old.final_by, state: "final" } : now;
  const f = JSON.parse(c.facts) as ClaimFacts, final = c.state === "final", job = !final && c.job_id ? ws.data.find<JobRow>("job", c.job_id) : null, photos = JSON.parse(final ? c.photos : job?.photos ?? "[]") as string[], miss = (what: string) => <em className="miss">{what}</em>;
  return (
    <>
      <p className="back no-print"><Link href="/app/claims">Claims</Link></p>
      <div className="row apart"><h1>{old ? "Earlier version of a claim" : final ? "Warranty claim" : "Draft warranty claim"}</h1><Print /></div>
      <div className={final ? undefined : "split wide-left"}>
        <article className="sheet paper">
          <p className="firm">{f.firm || "Your firm"}, {nice(c.dated)}{!final && ". Draft, not sent"}</p>
          <p>To: {c.addressed || miss("who the claim goes to")}</p>
          <h2>{c.part ? `Claim for ${c.part}` : miss("The part you claim for")}</h2>
          <dl className="facts"><div><dt>System</dt><dd>{f.name}{f.place && `, ${f.place}`}{f.zip && ` ${f.zip}`}</dd></div><div><dt>Size</dt><dd>{f.kw} kW</dd></div><div><dt>Equipment</dt><dd>{f.equipment || "not given"}</dd></div><div><dt>Installed</dt><dd>{f.installed ? nice(f.installed) : "not given"}</dd></div><div><dt>Serial number</dt><dd>{c.serial || miss("not given")}</dd></div></dl>
          <h3>What was measured</h3>
          {f.since && f.lost ? <p>From {nice(f.since)} to {nice(f.day)} the system made {Math.round(f.lost.made).toLocaleString("en-US")} kWh on {plural(f.lost.days, "day")} with figures.{f.lost.days > 0 && <> Normal output for those days would have been about {Math.round(f.lost.normal).toLocaleString("en-US")} kWh, so it made {pct(f.lost.made / f.lost.normal)} of normal. The shortfall is {kwh(f.lost)}.</>}{f.blankDays > 0 && ` On ${plural(f.blankDays, "more day")} the export has no figure. Those are not counted.`}</p> : <p>The metered output by month is below. No lasting shortfall was measured when this was drafted.</p>}
          {f.odd.map((o) => <p key={o.name}>{o.name} {o.dead ? "gave nothing" : `gave ${pct(o.ratio)} of ${o.twin ? "what its twins gave" : "its usual share"}`} since about {nice(o.since)}, while the other parts of the same system carried on.</p>)}
          {f.repaired && <p>It is working again since {nice(f.repaired)}.</p>}
          <p>{f.bySize ? f.basis === "alone" ? "The system has no earlier, better record. So normal output is worked out from its size and direction, and the weather from its own best days." : "The system has no earlier, better record. So normal output is worked out from its size and from what its neighbors made for each kW on the same days." : <>Normal output is worked out from the system&apos;s own record at the same time of year, and the weather from {HOW[f.basis]}.</>} The start date and the shortfall are estimates; the metered figures are not.{f.lost && f.lowNear > 0 && ` ${f.lowNear} of the ${f.near} systems it is compared with were low at the same time, so the shortfall may be larger than stated here.`}</p>
          <h3>What was found on site</h3>{c.cause ? <p className="kept">{c.cause}</p> : <p>{miss("Fill this in after the visit.")}</p>}
          <h3>What we ask for</h3>{c.ask ? <p className="kept">{c.ask}</p> : <p>{miss("a replacement, labor, or both")}</p>}
          <h3>Metered output by month</h3><div className="scroll" tabIndex={0} role="region" aria-label="Metered output by month"><table><thead><tr><th scope="col">Month</th><th scope="col" className="n">kWh</th><th scope="col" className="n">Days with a figure</th><th scope="col" className="n">Without</th></tr></thead><tbody>{f.months.map((m) => <tr key={m.month}><th scope="row">{new Date(`${m.month}-01T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", year: "numeric" })}</th><td className="n">{m.days ? Math.round(m.made).toLocaleString("en-US") : ""}</td><td className="n">{m.days}</td><td className="n">{m.blank}</td></tr>)}</tbody></table></div>
          {photos.length > 0 && <div className="photos">{photos.map((p, i) => <img key={p} src={`/api/files/${p}?view=1`} alt={`Photo ${i + 1} from the visit`} />)}</div>}
        </article>
        <aside className="no-print">{old ? <p className="note">{old.final_by} finished this version on {nice(dayOf(ws, old.finished_at))}. The claim was opened again after that. <Link href={`/app/claims/${c.id}`}>See it as it is now</Link></p> : final ? <p className="note">Finished by {c.final_by}. <Act path={`/api/claims/${c.id}`} body={{ state: "draft" }}>Open it again</Act></p> : <section className="sheet" aria-labelledby="fill"><h2 id="fill">Your part</h2><ClaimForm c={c} /><p>When it is complete, mark it as finished. Then print it or save it as a PDF, and send it to the maker yourself.</p><Act path={`/api/claims/${c.id}`} body={{ state: "final" }} quiet={false}>Mark as finished</Act></section>}
          {!old && versions.length > 0 && <section className="sheet" aria-labelledby="before"><h2 id="before">Finished before</h2><p>Each version is kept as it was.</p><ul>{versions.map((v) => <li key={v.id}><Link href={`/app/claims/${c.id}?version=${v.id}`}>{nice(dayOf(ws, v.finished_at))}, {timeOf(ws, v.finished_at)}, by {v.final_by}</Link></li>)}</ul></section>}
          <p><Link href={`/app/systems/${c.site_id}`}>Open the system</Link></p>{!old && <Remove path={`/api/claims/${c.id}`} can={claimRemoval(ws, now)} then="/app/claims">Delete claim</Remove>}</aside>
      </div>
    </>
  );
}
