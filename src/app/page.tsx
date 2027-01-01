import type { Metadata } from "next";
import Link from "next/link";
import { product } from "@config";
import { Street } from "@/client/street";
import { kwh, nice, pct, REASONS } from "@/product/words";
import { Found } from "./found";
import { R } from "./results";
import sample from "./sample.json";
import { Site } from "./site";
import { Do } from "@/client/account-forms";
export const metadata: Metadata = { title: { absolute: "SolarSag: find the home solar systems that make less than they should" }, description: "For firms that look after home solar. Upload monitoring exports and see which systems make less than they should, since when, the likely reason and what it costs." };

const need = sample.fleet.filter((s) => s.group === "decide"), c = sample.claim, v = R.views.all;
const Span = ({ s }: { s: (typeof sample.fleet)[number] }) => { const low = s.level === null ? 0 : Math.max(0, 1 - s.level), y = 12 + low * 118; return <li data-need={s.group === "decide" || undefined} data-area={s.group === "area" || undefined}><svg viewBox="0 0 60 100" preserveAspectRatio="none"><path className="taut" d="M0 12H60" /><path className="wire" d={`M0 12Q30 ${12 + (y - 12) * 1.25} 60 12`} /><path className="post" d="M0 4V100" /></svg></li>; };
export default function Home() {
  return (
    <Site wide>
      <Street start={<div className="row"><Do path="/api/sample" then="/app">Open a sample fleet</Do><Link className="button quiet" href="/sign-up">Create account</Link></div>} />

      <section className="h-line"><h2>{sample.fleet.length} roofs. {need.length} need a decision.</h2><p>This is the made-up sample fleet. A tight wire is a roof that makes what it should.</p>
        <ul className="wire-row" aria-hidden="true">{sample.fleet.map((s) => <Span key={s.name} s={s} />)}</ul>
        <ul className="names">{need.map((s) => <li key={s.name}><b>{s.name}</b> {REASONS[s.reason as keyof typeof REASONS].name}</li>)}</ul>
        <p>The four that hang to the ground together share one town. That is one outage, not four faults, and SolarSag says so.</p>
      </section>

      <section className="h-read"><div><h2>It reads the export you already have</h2><p>CSV, Excel or zip, by day or by hour, one system or all of them. You see how each column was read, and change it if it is wrong.</p><p>An empty cell stays empty. A zero stays a zero. That difference decides whether you drive out or call about the Wi-Fi.</p></div>
        <div className="scroll" tabIndex={0} role="region" aria-label="An export and how its columns are read"><table><thead><tr className="read-as"><th scope="col">the day</th><th scope="col">Okafor, Inverter 1</th><th scope="col">Okafor, Inverter 2</th><th scope="col">Tran</th><th scope="col">not used</th></tr></thead><tbody><tr><td>Date/Time</td><td>OKAFOR INV-1 (Wh)</td><td>OKAFOR INV-2 (Wh)</td><td>Tran Res. kWh</td><td>Grid import</td></tr><tr><td>06/01/2027</td><td className="n">23410</td><td className="n">23180</td><td className="n">39.6</td><td className="n">4.1</td></tr><tr><td>06/02/2027</td><td className="n">22870</td><td className="n">22640</td><td className="n">38.9</td><td className="n">5.0</td></tr><tr><td>06/03/2027</td><td className="n">23050</td><td className="n hit">0</td><td className="n">39.1</td><td className="n">4.4</td></tr><tr><td>06/04/2027</td><td className="n">23290</td><td className="n hit">0</td><td className="hit"><span className="hide">empty</span></td><td className="n">4.8</td></tr></tbody></table></div>
      </section>

      <section className="h-claim"><article aria-label="Part of a draft claim"><p className="firm">{c.firm}. Draft, not sent</p><h3>What was measured</h3><p>From {nice(c.since)} to {nice(c.day)} the system made {c.made.toLocaleString("en-US")} kWh. Normal output for those days would have been about {c.normal.toLocaleString("en-US")} kWh, so it made {pct(c.made / c.normal)} of normal. The shortfall is {kwh(c)}.</p><h3>What was found on site</h3><p className="empty">Fill this in after the visit.</p></article>
        <div><h2>A claim that says only what you can show</h2><p>We guess the reason to help you pack the van. The guess never goes in the claim. What broke is for the person who was on the roof to write.</p><p>The loss is always two figures, because nobody metered the energy that wasn&apos;t made.</p></div>
      </section>

      <section className="h-found"><h2>What it finds, and what it misses</h2><p className="lead">We put made-up faults into the real records of {v.systems.toLocaleString("en-US")} home systems that we had not looked at before.</p>
        <Found view={v} rows={["stop 1", "part 0.5", "part 0.33", "part 0.2", "part 0.1", "shade 0.4", "shade 0.2", "dirt 0.2"]} />
        <p>On the same records left as they were, it raised {v.flags.low} low-output flags for every 100 systems in a year, against {v.flags.year60} for the year-ago rule. Two of three came in winter, and most of those were gone within four weeks. Nobody labeled the causes, so we can&apos;t say how many were real faults. <Link prefetch={false} href="/method">All sizes, and how it does without neighbors</Link></p>
      </section>

      <section className="h-left"><div><h2>The installer is gone. The roof is still there.</h2><ol><li>Take the owner&apos;s export as far back as it goes. Old years show what normal was.</li><li>See about when it fell, even if that was before you got the call.</li><li>Drive out knowing what to check first.</li></ol></div></section>

      <section className="h-last"><h2>Look at one bad roof before you sign up</h2><p>The sample fleet needs no account. Your own first {product.trial.limits.systems} systems are free for {product.trialDays} days.</p><div className="row"><Do path="/api/sample" then="/app">Open a sample fleet</Do><Link prefetch={false} href="/pricing">See the prices</Link></div></section>
    </Site>
  );
}
