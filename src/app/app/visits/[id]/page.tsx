import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Remove } from "@/client/bits";
import { Print } from "@/client/print";
import { Decide, MakeClaim, Photos, WriteUp } from "@/client/visit-forms";
import { iso, num } from "@/engine/days";
import { visitRemoval } from "@/product/finished";
import { fleet, type Seen } from "@/product/fleet";
import { firmOf, type JobRow } from "@/product/records";
import { BASIS, kwh, nice, pct, REASONS } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { JobLine, Sag, saying } from "../../parts";
import { today } from "@/server/zone";

export const metadata: Metadata = { title: "Visit" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const ws = await pageWorkspace(), j = ws.data.find<JobRow>("job", (await params).id); if (!j) notFound();
  const s = fleet(ws).stands.find((x) => x.site.id === j.site_id); if (!s) notFound();
  const seen = JSON.parse(j.seen) as Seen, r = seen.reason ? REASONS[seen.reason] : null, photos = JSON.parse(j.photos) as string[], now = today(ws), site = s.site, done = j.state === "done";
  return (
    <>
      <p className="back no-print"><Link href="/app/visits">Visits</Link></p>
      <div className="row apart"><h1>{site.name}</h1><Print /></div>
      <article className="sheet paper">
        <p className="firm">{firmOf(ws).name}. Visit sheet{j.visit_on && `, ${nice(j.visit_on)}`}{j.visitor && `, ${j.visitor}`}</p>
        <div className="split even"><dl className="facts"><div><dt>Where</dt><dd>{[site.place, site.zip].filter(Boolean).join(", ") || "not given"}</dd></div><div><dt>System</dt><dd>{site.kw} kW, {site.equipment || "equipment not given"}</dd></div><div><dt>Roof</dt><dd>{site.tilt === null ? "tilt not given" : `${site.tilt}° tilt`}, {site.azimuth === null ? "direction not given" : `${site.azimuth}°`}</dd></div>{site.installed && <div><dt>Installed</dt><dd>{nice(site.installed)}</dd></div>}</dl>
          <div><p><b>{seen.state === "silent" ? "No production or no data when this was planned." : seen.level !== null ? `Made ${pct(seen.level)} of ${seen.state === "weak" ? "what its size should give" : "normal"} when this was planned.` : "Planned without a measured drop."}</b>{j.since && ` It began about ${nice(j.since)}.`} {seen.lost && seen.lost.days > 0 && `Lost by then: ${kwh(seen.lost)}.`}</p><p>Now: {saying(s)}</p><Sag weeks={s.weeks} low={s.state === "low" || s.state === "silent" || s.state === "weak"} wide /><p><small>Compared with {BASIS[seen.basis].short}.</small></p></div></div>
        {seen.odd.map((o) => <p key={o.name}><b>{o.name}</b> {o.dead ? "gave nothing" : `gave ${pct(o.ratio)} of ${o.twin ? "what its twins gave" : "its usual share"}`} since about {nice(o.since)}.</p>)}
        {r && !done && <><h2>Check first</h2><p>Most likely: {r.name.toLowerCase()}. That is a guess from the figures.</p><ul className="boxes">{r.check.map((c) => <li key={c}>{c}</li>)}<li>Write down the serial number of any part that failed.</li></ul></>}
        {j.why && <p><b>Note:</b> {j.why}</p>}{site.note && <p><b>About this roof:</b> {site.note}</p>}
        {done && <><h2>What was found</h2><p><b>{j.cause}</b>{j.fixed_on ? `, working again since ${nice(j.fixed_on)}` : ", not repaired yet"}</p><p className="kept">{j.found}</p><JobLine j={j} s={s} /></>}
        {photos.length > 0 && <div className="photos">{photos.map((p, i) => <img key={p} src={`/api/files/${p}?view=1`} alt={`Photo ${i + 1} from the visit`} />)}</div>}
        {!done && <div className="blank print-only"><h2>What was found</h2><p>Cause</p><p>Measured</p><p>Serial numbers</p><p>Working again since</p></div>}
        <p><small>For trained people only. Shut down and test by your own rules. This sheet does not say that the system is safe.</small></p>
      </article>
      <div className="split even no-print">
        <section className="sheet" aria-labelledby="up"><h2 id="up">{done ? "Change what was found" : "After the visit"}</h2><WriteUp id={j.id} cause={j.cause} found={j.found} fixed={j.fixed_on ?? ""} today={now} /></section>
        <div><section className="sheet" aria-labelledby="ph"><h2 id="ph">Photos</h2><Photos id={j.id} photos={photos} /></section>
          {done ? <section className="sheet" aria-labelledby="cl"><h2 id="cl">Is a part under warranty?</h2><MakeClaim site={site.id} job={j.id} /></section> : <section className="sheet" aria-labelledby="mv"><h2 id="mv">Change the plan</h2><Decide site={site.id} tomorrow={iso(num(now) + 1)} id={j.id} state={j.state} why={j.why} on={j.visit_on ?? undefined} visitor={j.visitor} /></section>}
          <p><Link href={`/app/systems/${site.id}`}>Open the system</Link></p><Remove path={`/api/visits/${j.id}`} can={visitRemoval(ws, j)} then="/app/visits">Delete visit</Remove></div>
      </div>
    </>
  );
}
