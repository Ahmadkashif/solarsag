import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Do } from "@/client/account-forms";
import { Remove } from "@/client/bits";
import { Story } from "@/client/story";
import { SystemForm } from "@/client/system-form";
import { Decide, MakeClaim } from "@/client/visit-forms";
import { iso, num } from "@/engine/days";
import { siteRemoval } from "@/product/finished";
import { claims, jobs } from "@/product/records";
import { dollars, fleet, story } from "@/product/fleet";
import { zipsKnown } from "@/product/zips";
import { showSite } from "@/product/show";
import { BASIS, kwh, maybeSnow, money, nice, pct, plural, REASONS } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { JobLine, ofSize, SeenLine, saying, why } from "../../parts";
import { dayOf } from "@/server/zone";

type P = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const ws = await pageWorkspace(); return { title: ws.data.find<{ name: string }>("site", (await params).id)?.name ?? "System" }; }

export default async function Page({ params }: P) {
  const ws = await pageWorkspace(), id = (await params).id, f = fleet(ws), s = f.stands.find((x) => x.site.id === id); if (!s) notFound();
  const t = f.tracks.get(id), own = f.parts.get(id), l = s.lost?.days ? s.lost : null, m = s.month?.days ? s.month : null, past = jobs(ws).filter((j) => j.site_id === id), papers = claims(ws).filter((c) => c.site_id === id), r = s.reason ? REASONS[s.reason] : null, other = s.guess?.other && s.reason !== "inverter" ? REASONS[s.guess.other] : null, w = why(s);
  const open = s.job && (s.job.state === "visit" || s.job.state === "waiting") ? s.job : null, down = s.state === "low" || s.state === "silent" || s.state === "weak" || s.odd.length > 0, asked = s.group === "ask", x = s.state === "weak" && s.size ? s.size.track : t, z = ofSize(s), g = s.guess?.facts;
  const facts = g ? [Number.isFinite(g.clearDays) && s.basis !== "alone" && `On bright days it makes ${pct(g.clearDays)} of normal.`, Number.isFinite(g.dullDays) && s.basis !== "alone" && `On dull days, ${pct(g.dullDays)}.`, g.peak !== null && `Its highest power on bright days is ${pct(g.peak)} of what it was.`, s.over >= 42 && `It slid for about ${Math.round(s.over / 7)} weeks before it settled.`].filter(Boolean) as string[] : [];
  const parts = own && s.parts.length > 0 ? s.parts.map((p) => { const x = own.get(p)!, last = x.kwh.slice(-Math.max(0, x.last - s.end) - 30).filter((v): v is number => v !== null); return { p, kwh: last.reduce((a, b) => a + b, 0), days: last.length, odd: s.odd.find((o) => o.name === p), low: s.uneven.find((o) => o.name === p) }; }) : [];
  return (
    <>
      <p className="back"><Link href="/app">Fleet</Link></p>
      <div className="lead-in"><h1>{s.site.name}</h1><p className="lead">{saying(s)}</p></div>
      {s.job && <div className="note">{<JobLine j={s.job} s={s} />}</div>}
      {l && <dl className="loss"><div><dt>Lost so far</dt><dd>{money(dollars(l, s.rate))}</dd><dd>{kwh(l)} over {plural(l.days, "day")} with figures</dd></div>{m && l.days > 30 && <div><dt>In the last 30 days</dt><dd>{money(dollars(m, s.rate))}</dd><dd>{kwh(m)}</dd></div>}<div><dt>Compared with</dt><dd>{s.state === "weak" && s.size?.by === "design" ? "a clear day by design" : BASIS[s.basis].short}</dd><dd>{s.state === "weak" ? s.size?.by === "design" ? "No earlier, better time is on record. So its best days are held against what a roof of this size and direction gives on a cloudless day." : "Its own past is no help here. So its output for each kW is held against that of its neighbors." : BASIS[s.basis].long}</dd></div></dl>}
      {l && s.lowNear > 0 && <p className="note"><b>Several neighbors are low too.</b> {s.lowNear} of the {s.near.length} make less than they used to. We read the weather from them, so the loss may be larger than shown, and it may have begun earlier.</p>}
      {s.state === "weak" && <p className="note"><b>Is {s.site.kw} kW the right size?</b> The comparison rests on it{s.site.tilt === null || s.site.azimuth === null ? ", and the direction or tilt of this roof is not given" : ""}. If the roof really has fewer panels, correct the size under &ldquo;System details&rdquo; below, and the loss goes away.</p>}
      {s.stale && <p className="note"><b>Its figures stop on {nice(iso(s.end))}.</b> Nobody can tell how it stands today.</p>}
      {s.quiet && <p className="note">{s.quiet === "zero" ? "The export has rows for these days, and they say 0. Some portals write 0 when nothing was received, so this can still be a broken upload." : "The export has no figures for these days, so nobody can say what the system made. It may be working."}</p>}
      {t && x && <section className="sheet" aria-label="Output against normal"><Story weeks={story(x, s.end).map((k) => ({ ...k }))} since={down && s.since !== null ? iso(s.since) : null} good={s.basis === "alone"} />{!l && <p>{BASIS[s.basis].long}</p>}{z && s.state !== "weak" ? <p>For its size: {z.level} {z.of}.</p> : !z && <p>There is too little record to say whether it gives enough for its size.</p>}{s.basis === "alone" && <p>With no neighbors nobody can tell a dull day from a bad one, so the drawing shows its good days only.</p>}{s.near.length > 0 && <details><summary>The {plural(s.near.length, "neighbor")} it is compared with</summary><p>{s.near.join(", ")}</p></details>}{s.grown.length > 0 && <p>Its good output jumped around {s.grown.map(nice).join(" and ")}. We took that as added panels and learned again from there.</p>}</section>}
      {s.state === "low" && !s.odd.length && s.since !== null && s.end - s.since < 60 && maybeSnow(iso(s.since)) && <p className="note"><b>Has it snowed there?</b> In our test on real records, about three of four drops flagged from November to March were gone within four weeks. If snow lies on the roof, wait and look again.</p>}
      {down && s.job?.state !== "explained" && <div className="split even">
        {r && <section className="sheet" aria-labelledby="why"><h2 id="why">Most likely: {(s.reason === "inverter" ? w! : r.name).replace(/^./, (c) => c.toLowerCase())}</h2><p>{r.looks} This is a guess from the figures. Check it on site.</p>
          {facts.length > 0 && <ul>{facts.map((x) => <li key={x}>{x}</li>)}</ul>}{s.odd.map((o) => <p key={o.name}><b>{o.name}</b> {o.dead ? "gives nothing" : `gives ${pct(o.ratio)} of ${o.twin ? "what its twins give" : "its usual share"}`} since about {nice(iso(o.since))}.{o.twin && !o.dead && " We don't know the size of each part. If this one has fewer panels, mark it as no fault."}</p>)}
          <h3>Look at this first</h3><ol>{r.check.map((c) => <li key={c}>{c}</li>)}</ol>{other && <p>It could also be this: {other.name.toLowerCase()}. {other.looks}</p>}<p><small>For trained people only. Follow your own rules for shutting down and testing. Nothing here says that a system is safe.</small></p></section>}
        <section className="sheet" aria-labelledby="do"><h2 id="do">{open ? "Change the plan" : "Decide"}</h2><Decide site={id} tomorrow={iso(num(s.today) + 1)} id={open?.id} state={open?.state} why={open?.why} on={open?.visit_on ?? undefined} visitor={open?.visitor} />{s.site.note && <p><b>Your note:</b> {s.site.note}</p>}</section>
      </div>}
      {asked && <section className="sheet" aria-labelledby="once"><h2 id="once">Check this once</h2><p>{s.size?.tier === "ask" ? `Its own record shows no drop, so this may always have been so. Is ${s.site.kw} kW right, and the direction? If yes, look for shade or a string that was never connected.` : "Parts of different size give different amounts. Is this one smaller, or does it face another way? If not, look at it."} When you know why, choose &ldquo;It is no fault&rdquo; and it stays quiet.</p><Decide site={id} tomorrow={iso(num(s.today) + 1)} state="explained" /></section>}
      {!down && !asked && !open && s.state !== "empty" && <details className="sheet"><summary>Plan a visit anyway</summary><Decide site={id} tomorrow={iso(num(s.today) + 1)} /></details>}
      {parts.length > 0 && <section className="sheet" aria-labelledby="parts"><h2 id="parts">Inverters and strings</h2><div className="scroll" tabIndex={0} role="region" aria-labelledby="parts"><table><thead><tr><th scope="col">Part</th><th scope="col" className="n">Last 30 days</th><th scope="col">Against its usual share and its twins</th></tr></thead><tbody>{parts.map((p) => <tr key={p.p}><th scope="row">{p.p}</th><td className="n">{p.days ? `${Math.round(p.kwh).toLocaleString("en-US")} kWh` : "no figures"}</td><td>{p.odd ? <b className="bad">{p.odd.dead ? "Nothing" : p.odd.twin ? `${pct(p.odd.ratio)} of its twins` : pct(p.odd.ratio)}, since {nice(iso(p.odd.since))}</b> : p.low ? <b>{pct(p.low.ratio)} of its twins. Check once.</b> : p.days ? "No clear change" : "Not known"}</td></tr>)}</tbody></table></div></section>}
      {past.length > 0 && <section className="sheet" aria-labelledby="past"><h2 id="past">What was decided</h2><ul className="plain">{past.map((j) => <li key={j.id}>{j.state === "done" ? <><b>{j.cause}</b>{j.fixed_on && `, working again since ${nice(j.fixed_on)}`}. {j.found} <Link href={`/app/visits/${j.id}`}>Open</Link></> : <><b>{j.state === "visit" ? <Link href={`/app/visits/${j.id}`}>Visit on {nice(j.visit_on)}</Link> : j.state === "waiting" ? "On wait" : "Explained"}</b> {j.why}</>}<br /><small>Then: <SeenLine seen={JSON.parse(j.seen)} /></small> {(j.state === "waiting" || j.state === "explained") && (j.finished_at ? <Link href={`/app/visits/${j.id}`}>Open the visit it came from</Link> : <Do path={`/api/visits/${j.id}`} method="DELETE" confirm="Take this back? The system shows up again if it is low.">Take back</Do>)}</li>)}</ul></section>}
      {t && <section className="sheet" aria-labelledby="paper"><h2 id="paper">Warranty claim</h2><p>A draft holds only what was measured. You add what you found on site.</p>{papers.length > 0 && <ul>{papers.map((c) => <li key={c.id}><Link href={`/app/claims/${c.id}`}>{c.state === "final" ? "Finished claim" : "Draft"} of {nice(dayOf(ws, c.created_at))}</Link></li>)}</ul>}<MakeClaim site={id} job={past.find((j) => j.state === "done")?.id} /></section>}
      <details className="sheet"><summary>System details</summary><SystemForm s={showSite(s.site)} zips={zipsKnown()} /><p className="danger"><Remove path={`/api/systems/${id}`} can={siteRemoval(ws, s.site)} then="/app/systems">Delete system</Remove></p></details>
    </>
  );
}
