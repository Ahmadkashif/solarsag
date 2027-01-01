import type { Metadata } from "next";
import Link from "next/link";
import { Found } from "../found";
import { FAULT, R } from "../results";
import { Site } from "../site";
export const metadata: Metadata = { title: "How well it works", description: "How SolarSag works out what a roof should make, how often it finds a fault of each size, how often it is wrong, and what was not tested." };
const V = R.views, CASES = [["all", "All neighbors"], ["two", "Two at most"], ["none", "No neighbors"]] as const, ROWS = Object.keys(FAULT).filter((k) => V.all.faults[k]), n = (x: number) => x.toLocaleString("en-US");
const T = ({ label, children }: { label: string; children: React.ReactNode }) => <div className="scroll sheet" tabIndex={0} role="region" aria-label={label}><table className="cases">{children}</table></div>;
export default function Page() {
  return (
    <Site>
      <div className="method"><h1>How well it works</h1><p className="lead">Tested on {n(V.all.systems)} home systems with {n(V.all.years)} years of daily records, chosen by area and not looked at until every limit was fixed.</p>
      <Found view={V.all} rows={ROWS} />
      <p>Each figure is how many of the made-up faults were found, by SolarSag and by a simple rule: the last 30 days are under 60% of the same days a year before. At 60% that rule raises {n(V.all.flags.year60)} flags for every 100 systems in a year on untouched records, and we raise {n(V.all.flags.low)}. At 80% it finds more small faults and raises {n(V.all.flags.year80)} flags for every 100 systems in a year.</p>

      <h2>Flags on records we did not touch</h2><p>New flags for every 100 systems in a year. The public records have no list of real faults, so we can&apos;t say how many of these are false. Read them as the most it could be wrong, and as the number of times it asks for your attention.</p>
      <T label="Flags on untouched records"><thead><tr><th scope="col">What was flagged</th>{CASES.map(([k, t]) => <th key={k} scope="col" className="n">{t}</th>)}</tr></thead><tbody>
        {([["low", "Low output"], ["silent", "No production or no data"], ["area", "The whole area is down"], ["year80", "Year-ago rule, under 80%"], ["year70", "Year-ago rule, under 70%"], ["year60", "Year-ago rule, under 60%"]] as const).map(([k, t]) => <tr key={k}><th scope="row">{t}</th>{CASES.map(([c]) => <td key={c} className="n">{V[c].flags[k]}</td>)}</tr>)}</tbody></T>

      <h2>Most real flags were short and came in winter</h2><p>With all neighbors there were 1,196 low flags on the untouched records. 793 of them came from November to March, and 589 of those were gone within four weeks. That looks like snow and short outages, but nobody wrote down the cause. 123 of the 1,196 stayed for more than twelve weeks. So in winter, wait a few weeks before you send somebody, unless the roof is clear.</p>

      <h2>With many neighbors, with two and with none</h2><p>Share of made-up faults found. In the product, each system says which case it is in.</p>
      <T label="Faults found with and without neighbors"><thead><tr><th scope="col">Fault</th>{CASES.map(([k, t]) => <th key={k} scope="col" className="n">{t}</th>)}<th scope="col" className="n">Days until found</th></tr></thead><tbody>{ROWS.map((k) => <tr key={k}><th scope="row">{FAULT[k]}</th>{CASES.map(([c]) => <td key={c} className="n">{V[c].faults[k]!.found}%</td>)}<td className="n">{Math.round(V.all.faults[k]!.days)}</td></tr>)}</tbody></T>

      <h2>The likely reason, the start and the loss</h2><p>For faults that were found, read 60 days later, with all neighbors.</p>
      <T label="Reason, start and loss"><thead><tr><th scope="col">Fault</th><th scope="col" className="n">First guess right</th><th scope="col" className="n">Start is off by</th><th scope="col" className="n">True loss inside our range</th></tr></thead><tbody>{ROWS.map((k) => { const f = V.all.faults[k]!; return <tr key={k}><th scope="row">{FAULT[k]}</th><td className="n">{f.reason}%</td><td className="n">{Math.round(f.late)} days</td><td className="n">{f.held}%</td></tr>; })}</tbody></T>

      <h2>When many roofs break at once</h2><p>The weather is read from the neighbors. If most of them fail within a few weeks, after hail or from one bad batch of inverters, it finds the drop late and shows the loss too small. In made-up towns of 24 roofs the range held the true loss for 97% of the faults we found with 9 broken roofs, 72% with 12 and 45% with 20. When more than a third of the neighbors are low too, the system page and the draft claim say that the loss may be larger.</p>

      <h2>How normal is worked out</h2>
      <ol className="big3"><li><b>The sun</b>A clear-sky formula gives what a roof of this size, tilt and direction could make on each date.</li><li><b>The weather</b>Your other systems within 25 miles tell how much of that got through. Without them we use the roof&apos;s own best days.</li><li><b>The roof itself</b>Its own record at the same time of year, for up to three years, takes care of trees, hills and habits of its inverter.</li></ol>
      <p>A roof is flagged when it stays more than 16% below normal over three weeks of figures, and still is a week later. The limit is wider in the dark months and for a restless roof. No model was trained. It is plain arithmetic.</p>
      <div className="split even"><section><h2>What was not tested</h2><ul><li>Real, labeled faults. All faults in the test were made up and laid over real records.</li><li>The comparison between inverters or strings of one roof. The records had whole systems only.</li><li>Whether the visits it suggests pay for themselves.</li><li>Roofs over 20 kW, batteries, and systems that limit export to the grid.</li></ul></section>
      <section><h2>Where the records come from</h2><p>The <a href="https://data.openei.org/submissions/4568">PVDAQ public datasets</a> of the US national laboratory now called NLR, used under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. We changed them for the test by adding made-up faults. No system from them is shown in this product. The sample fleet is made up.</p><p>Seen it get one wrong? <Link prefetch={false} href="/contact">Tell us</Link>.</p></section></div></div>
    </Site>
  );
}
