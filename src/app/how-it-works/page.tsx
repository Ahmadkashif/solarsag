import type { Metadata } from "next";
import Link from "next/link";
import { REASONS } from "@/product/words";
import { Site } from "../site";
export const metadata: Metadata = { title: "How it works", description: "From a monitoring export to a planned visit or a draft warranty claim: what SolarSag reads, compares, says and leaves to you." };
const SHAPES: [keyof typeof REASONS, string][] = [["stopped", "M4 14H60L64 58H196"], ["part", "M4 14H70L76 32H196"], ["capped", "M4 14H70L76 34L92 16L104 34L120 34L132 15L146 34L172 34L184 16L196 34"], ["on and off", "M4 14H70L80 52L92 14L106 54L118 14H134L146 52L158 14L172 54L184 14H196"], ["shade", "M4 14H60C90 14 110 34 140 36H196"], ["slow", "M4 14H40L196 40"]];
export default function Page() {
  return (
    <Site>
      <h1>From an export to a van on the way</h1><p className="lead">You keep your monitoring portals. SolarSag reads what they let you download.</p>
      <ol className="line">
        <li><h2>Bring your list of roofs</h2><p>A spreadsheet with a name, a ZIP code and the panel size is enough. It may ask you once where a ZIP code is. Tilt, direction and the install date make it better.</p></li>
        <li><h2>Add the exports</h2><p>Daily energy as CSV, Excel or a zip, for one system or all of them. Hourly power and lifetime meters work too: they are added up to days. You see how each column was read and which system each name is, and put it right before it counts.</p></li>
        <li><h2>Each roof is held against its neighbors</h2><p>Your other systems within 25 miles tell us how sunny a day was. Normal is what this roof made in that weather at the same time of year before. Once the figures are in, no weather service is asked, and other firms&apos; systems are never used.</p></li>
        <li><h2>Decide on the short list</h2><p>For each roof that sags you see since when, the likely reason and what it has cost, as a range. Plan a visit, wait, or write down why it is no fault. An explained roof stays quiet until it falls clearly further.</p></li>
        <li><h2>Go, write it up, and see if it worked</h2><p>The visit sheet says what to check first. After the repair, SolarSag watches the output and tells you whether it came back.</p></li>
        <li><h2>Claim what a warranty covers</h2><p>A draft claim holds only what was measured: the dates, the shortfall as a range and 14 months of metered output. The cause is a blank line until you have been there.</p></li>
      </ol>
      <h2>What the shape of a drop can tell</h2><p>The line is normal, the wire is what the roof made. These are guesses to check on site.</p>
      <ul className="shapes">{SHAPES.map(([k, d]) => <li key={k}><svg viewBox="0 0 200 64" aria-hidden="true"><path d="M4 14H196" stroke="#8fa3ae" /><path d={`${d}L196 14H4Z`} fill="#f9c9b3" /><path d={d} fill="none" stroke="var(--sag)" strokeWidth="3.5" strokeLinejoin="round" /><path d="M4 6V64M196 6V64" stroke="var(--ink)" strokeWidth="4" strokeLinecap="round" /></svg><h3>{REASONS[k].name}</h3><p>{REASONS[k].looks}</p></li>)}</ul>
      <div className="split even"><section><h2>What it will not do</h2><ul><li>Say that a system is safe.</li><li>Tell a homeowner to open or touch anything.</li><li>Tell a dead system from a broken upload when the export doesn&apos;t. It says &ldquo;no production or no data&rdquo; and sends you to the connection first.</li><li>Log in to a portal for you. It has no link to any inverter maker.</li></ul></section>
      <section><h2>When you have few systems</h2><p>With no other system of yours within 25 miles, a roof is held against its own best days. Clear faults still show. Small and slow ones take longer. The product says on every system which case it is in.</p><p><Link prefetch={false} href="/method">See how much is missed in each case</Link></p></section></div>
    </Site>
  );
}
