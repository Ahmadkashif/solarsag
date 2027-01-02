import type { Metadata } from "next";
import Link from "next/link";
import { iso, num } from "@/engine/days";
import { dollars, type Fleet, fleet, type Group, type Stand } from "@/product/fleet";
import { firmOf } from "@/product/records";
import { money, nice, plural } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { JobLine, Roof, Sag, saying } from "./parts";

export const metadata: Metadata = { title: "Fleet" };
const worth = (s: Stand) => (s.state === "silent" ? 1e9 : 0) + (s.month ? (s.month.low + s.month.high) * s.rate : 0);

function Start({ systems, firm }: { systems: number; firm: boolean }) {
  return <><h1>Let&apos;s find the roofs that sag</h1><ol className="steps">
    <li data-done={firm || undefined}><h2><Link href="/app/firm">Set up your firm</Link></h2><p>Its name, and what a kWh is worth to your owners.</p></li>
    <li data-done={systems > 0 || undefined}><h2><Link href="/app/systems/import">Add your systems</Link></h2><p>A list from a spreadsheet with name, ZIP code and panel size, or <Link href="/app/systems">one by one</Link>.</p></li>
    <li><h2><Link href="/app/uploads">Upload a monitoring export</Link></h2><p>Energy by day, two years or more if you can.</p></li></ol></>;
}
function Lead({ f, by }: { f: Fleet; by: (g: Group) => Stand[] }) {
  const need = by("decide"), rate = (s: Stand) => dollars(s.month!, s.rate), sums = need.filter((s) => s.month?.days).map(rate), total = { low: sums.reduce((a, x) => a + x.low, 0), high: sums.reduce((a, x) => a + x.high, 0) };
  // Nothing is called fine today on figures that are weeks old, or while a question is open.
  const to = nice(iso(f.end!)), old = f.stands.every((s) => s.stale || s.state === "empty"), ask = by("ask").length, back = num(f.stands[0]!.today) - f.end!;
  const head = need.length ? `${plural(need.length, "system")} need${need.length === 1 ? "s" : ""} a decision` : old ? `The figures stop on ${to}` : ask ? `${plural(ask, "system")} to check once` : back > 7 ? `Nothing needed a decision on ${to}` : "Nothing needs a decision";
  return <div className="lead-in"><h1>{head}</h1>
    {old && <p className="note"><b>These figures are {plural(back, "day")} old.</b> Nobody can tell from them how the roofs stand today. <Link href="/app/uploads">Upload a newer export</Link></p>}
    <p className="lead">{need.length && total.high >= 1 ? `Together they lost ${money(total)} in the last 30 days. ` : ""}{plural(f.stands.length, "system")}, with figures to {to}.</p></div>;
}
const Small = ({ title, note, list, open }: { title: string; note: string; list: Stand[]; open?: boolean }) => list.length > 0 && (
  <details className="group" open={open}><summary>{title} <span className="count">{list.length}</span></summary><p>{note}</p><ul className="quiet-list">{list.map((s) => <li key={s.site.id}><div><Link href={`/app/systems/${s.site.id}`}>{s.site.name}</Link><p>{saying(s)}</p>{s.job && <JobLine j={s.job} s={s} />}</div>{s.weeks.some((w) => w !== null) && <Sag weeks={s.weeks} low={s.state === "low" || s.state === "silent" || s.state === "weak"} />}</li>)}</ul></details>
);

export default async function Page() {
  const ws = await pageWorkspace(), f = fleet(ws), by = (g: Group) => f.stands.filter((s) => s.group === g).sort((a, b) => worth(b) - worth(a) || a.site.name.localeCompare(b.site.name));
  if (f.end === null) return <Start systems={f.stands.length} firm={firmOf(ws).ready} />;
  const places = new Map<string, Stand[]>(); for (const s of by("area")) { const k = s.site.place || s.site.zip || "One area"; places.set(k, [...(places.get(k) ?? []), s]); }
  return (
    <>
      <div className="row apart"><Lead f={f} by={by} /><p className="row"><Link className="button" href="/app/uploads">Upload an export</Link><a className="button quiet" href="/api/fleet/file" download>Download the list</a></p></div>
      {places.size > 0 && <section className="area" aria-labelledby="area"><h2 id="area">Whole area down</h2>{[...places].map(([p, l]) => <p key={p}><b>{p}: all {plural(l.length, "system")} went quiet together.</b> Ask the utility about a power cut, and check the weather, before you send anyone. {l.map((s, i) => <span key={s.site.id}>{i ? ", " : ""}<Link href={`/app/systems/${s.site.id}`}>{s.site.name}</Link></span>)}</p>)}</section>}
      {by("decide").length > 0 && <ul className="roofs">{by("decide").map((s) => <Roof key={s.site.id} s={s}>{s.job && <JobLine j={s.job} s={s} />}</Roof>)}</ul>}
      <p className="key"><small>The straight line is normal output. The wire is what the roof made, week by week, over half a year. The likely reason is a guess to check on site.</small></p>
      <Small open title="Check once" note="These are steady, but lower than their size says. It can be the roof, or a wrong size in the record. Open each one and settle it." list={by("ask")} />
      <Small open title="Planned or on wait" note="These have an open visit, or someone chose to look again later." list={by("planned")} />
      <Small open title="Repaired, being checked" note="We compare the output since the repair with normal." list={by("checking")} />
      <Small open title="No newer figures" note="Nothing can be said about these until there is an upload with recent days." list={by("nodata")} />
      <Small title="Explained" note="Low, but someone wrote down why. They come back if output falls clearly further." list={by("explained")} />
      <Small title="Still learning" note="Too little record to call a drop. Only a full stop can be seen." list={by("learning")} />
      <Small title="Making what they should" note="Small drops can hide here: a loss of 10% is missed more often than not. This says nothing about whether a system is safe." list={by("fine")} />
    </>
  );
}
