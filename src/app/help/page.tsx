import type { Metadata } from "next";
import Link from "next/link";
import { Site } from "../site";
export const metadata: Metadata = { title: "Help", description: "Exports, columns, neighbors, zeros, loss ranges, visits and claims in SolarSag, explained in short answers." };
const Q: [string, [string, React.ReactNode][]][] = [
  ["Getting the figures in", [
    ["What should I export?", <>Energy by day, as far back as the portal goes. Two years or more is best. If the portal only gives a month or a year at a time, add the files one after the other, or put them in one zip and choose a file at a time.</>],
    ["Where do I find latitude and longitude?", <>Open any map website, find the house and right-click it, or press and hold on a phone. Copy the two figures as they are, such as 38.6, -100.9. Systems with the same ZIP code get the same place, so once for each ZIP code is enough.</>],
    ["Which portals work?", <>Any that gives you a CSV or Excel file with a date and a figure. We are not linked to any maker. If a layout is read wrong, choose the right column yourself, and <Link href="/contact">tell us the headings</Link>.</>],
    ["The dates came out wrong", <>Set &ldquo;Dates such as 3/4 are written&rdquo; on the upload page. A file with dates in the future is refused, because that is the usual sign.</>],
    ["What if uploads overlap?", <>For a day that is in two files, the later upload counts. An empty cell never hides a figure you already had.</>],
    ["An export names systems differently", <>Pick the right system once. The next export with the same name is matched for you.</>],
  ]],
  ["What the list says", [
    ["What does “no production or no data” mean?", <>The export shows nothing for days when the neighbors made power. Most exports can&apos;t tell a dead system from a lost connection, so check the connection first.</>],
    ["What does “the whole area is down” mean?", <>All systems near each other went quiet together. That is more often the grid, snow or one shared connection than several broken roofs.</>],
    ["Why is a small loss not flagged?", <>A drop has to pass 16% over three weeks, more in winter and more for a restless roof. Below that we would send you to too many healthy roofs. The <Link href="/method">method page</Link> has how often each size is found.</>],
    ["What about snow?", <>A roof under snow makes little, and we can't see the snow. In our test most drops flagged in winter were gone within four weeks. If it has snowed there, choose “Wait and look again”.</>],
    ["Why is the loss a range?", <>Nobody measured what the roof would have made. In our test the range held the true loss about nine times in ten for clear faults, and less often for small or slow ones.</>],
    ["What if many roofs break at once?", <>After hail, for example. The neighbors then look like dull weather, so a drop is found later and the loss comes out too small. When more than a third of the neighbors are low too, the system page and the draft claim say so.</>],
    ["I added panels", <>Output that jumps up is taken as a bigger system. It learns again for about three months, and won&apos;t flag a drop in that time, except a full stop. Change the panel size too.</>],
    ["Why does a new system say “still learning”?", <>Normal comes from a year of its own figures. Until then it is held against its neighbors only: a full stop is seen, and an output that is far too low for its size.</>],
    ["What does “check once” mean?", <>The roof is steady, but it makes less than 85% of what its neighbors make for each kW, or one inverter gives less than its twin. Often there is a reason: another direction, shade, or a wrong size in the list. Settle it once and it stays quiet.</>],
    ["What if a roof was weak from the first day?", <>Its own past then looks normal. So each roof is also held against its size: against the output for each kW of its neighbors, or a clear day by design if it has none. Below 65% of its neighbors it needs a decision. With one or two neighbors, or none, the line is 55%. Check that the size in kW is right.</>],
    ["Why does it say that my figures are old?", <>Figures older than five weeks can&apos;t show how a roof stands today. Roofs that were fine then move to “No newer figures”. Roofs that were low stay on the list.</>],
  ]],
  ["Visits and claims", [
    ["Is the likely reason reliable?", <>It is a first guess from the shape of the drop. It is good for stops, and right about five to nine times in ten for other clear faults. Slow slides are the hardest. Always check on site.</>],
    ["Who can delete a finished claim?", <>Only an owner of the workspace, also if someone has opened the claim again. The same holds for a visit that was written up, and for a system or an upload behind either. When a finished claim is opened again, the finished version is kept on its page.</>],
    ["Can I tell the owner their system is safe?", <>Not from this. SolarSag looks at energy only. It can&apos;t see a damaged cable or a hot connector on a roof that makes full power.</>],
    ["Do you send the claim?", <>No. You finish it, print it or save it as a PDF, and send it to the maker yourself.</>],
    ["Why can’t I change a finished claim?", <>So that your copy stays the one you sent. &ldquo;Open it again&rdquo; makes it a draft.</>],
  ]],
  ["Your account", [
    ["Can I take everything out?", <>Yes. Workspace, then Export: every record and every file in one zip.</>],
    ["Who can see my fleet?", <>Only the people in your workspace. Systems of other firms are never used to judge yours, and yours are never used for theirs.</>],
  ]],
];
export default function Page() {
  return <Site><h1>Help</h1><div className="asks">{Q.map(([t, list]) => <section key={t}><h2>{t}</h2><div>{list.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section>)}</div><p>Not here? <Link href="/contact">Write to us</Link>.</p></Site>;
}
