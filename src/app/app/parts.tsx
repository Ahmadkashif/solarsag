import Link from "next/link";
import { iso } from "@/engine/days";
import { dollars, type Seen, type Stand } from "@/product/fleet";
import type { JobRow } from "@/product/records";
import { BASIS, brief, kwh, money, nice, pct, plural, REASONS } from "@/product/words";

/** 26 weeks of made against normal, strung between two posts at 100%. */
export function Sag({ weeks, low, wide }: { weeks: (number | null)[]; low?: boolean; wide?: boolean }) {
  const W = 156, H = 44, top = 13, x = (i: number) => 5 + (i / Math.max(1, weeks.length - 1)) * (W - 10), y = (v: number) => Math.min(H - 3, Math.max(3, top + (1 - v) * (H - top - 3)));
  const runs: number[][] = []; weeks.forEach((v, i) => { if (v === null) return; const last = runs.at(-1); if (last && last.at(-1) === i - 1) last.push(i); else runs.push([i]); });
  const known = weeks.filter((v): v is number => v !== null), now = known.at(-1);
  return (
    <svg className={wide ? "sag wide" : "sag"} data-low={low || undefined} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={now === undefined ? "No weeks to show yet." : `Last 26 weeks against normal. The latest is ${pct(now)}, the lowest ${pct(Math.min(...known))}.`}>
      <path className="post" d={`M5 ${H}V${top - 6}M${W - 5} ${H}V${top - 6}`} /><path className="taut" d={`M5 ${top}H${W - 5}`} />
      {runs.map((r) => <g key={r[0]}>{r.length > 1 && <path className="gap" d={`M${x(r[0]!)} ${top}${r.map((i) => `L${x(i)} ${Math.max(top, y(weeks[i]!))}`).join("")}L${x(r.at(-1)!)} ${top}Z`} />}<path className="wire" d={r.length > 1 ? r.map((i, n) => `${n ? "L" : "M"}${x(i).toFixed(1)} ${y(weeks[i]!).toFixed(1)}`).join("") : `M${x(r[0]!) - 1} ${y(weeks[r[0]!]!)}h2`} /></g>)}
    </svg>
  );
}

/** What it makes for its size. `of` is the thing it is held against. */
export const ofSize = (s: Stand) => (!s.size || s.size.tier === "none" ? null : s.size.by === "neighbors" ? { level: pct(s.size.level), of: `of what ${s.basis === "many" ? "its neighbors make" : "its best neighbor makes"} for each kW` } : { level: pct(s.size.level), of: "of what a roof of its size should give on a clear day" });
const gap = (s: Stand) => s.uneven.map((u) => `${u.name} gives ${pct(u.ratio)} of what ${s.parts.length > 2 ? "the other parts give" : "its twin gives"}.`).join(" ");
const days = (s: Stand) => s.end - (s.since ?? s.end) + 1;
/** One sentence on how a system stands. Never says that a system is safe. */
export function saying(s: Stand): string {
  const z = ofSize(s);
  if (s.group === "ask") return s.size?.tier === "ask" && z ? `Steady, but it makes only ${z.level} ${z.of}. ${gap(s)}`.trim() : gap(s);
  switch (s.state) {
    case "weak": return `Makes ${z!.level} ${z!.of}, ${s.size!.born ? "since its first figures" : `since about ${nice(iso(s.since!))}`}.`;
    case "silent": return `No production or no data for ${plural(days(s), "day")}. Check the connection first.`;
    case "low": return s.stale ? `Made ${pct(s.level)} of normal when its figures stopped on ${brief(iso(s.end))}, since ${brief(iso(s.since!))}.` : `Makes ${pct(s.level)} of normal, since ${brief(iso(s.since!))}.`;
    case "area": return s.since === null ? "The whole area is down. Its neighbors made next to nothing too." : `The whole area is down since ${brief(iso(s.since))}. Its neighbors went quiet too.`;
    case "learning": return "Still learning what is normal. That takes a year of figures.";
    case "unsure": return "Too few days with figures to say anything.";
    case "old": return `Its figures stop on ${brief(iso(s.end))}. Upload newer ones, or check its connection.`;
    case "empty": return "No figures yet.";
    default: return s.odd.length ? `The whole system makes ${pct(s.level)} of normal, but one part gives less than its share.` : `Makes ${pct(Math.min(s.level, 1.2))} of normal.`;
  }
}
export const why = (s: Stand) => (s.reason && s.reason !== "no output" ? s.odd.length ? `${s.odd.map((o) => o.name).join(" and ")} ${s.odd.some((o) => o.dead) ? "gives nothing" : s.odd.some((o) => o.twin) ? "gives less than its twin" : "gives less than its share"}` : REASONS[s.reason].name : null);

export function Roof({ s, children }: { s: Stand; children?: React.ReactNode }) {
  const l = s.lost?.days ? s.lost : null, w = why(s);
  return (
    <li className="roof">
      <div><h3><Link href={`/app/systems/${s.site.id}`}>{s.site.name}</Link></h3><p>{saying(s)}</p>{w && <p className="maybe"><b>{w}</b>, most likely</p>}{children}</div>
      <Sag weeks={s.weeks} low={s.state === "low" || s.state === "silent" || s.state === "weak"} />
      <p className="cost">{l ? <><b>{money(dollars(l, s.rate))}</b> <small>lost so far, {kwh(l)}</small></> : s.quiet === "blank" ? <small>Nobody can tell what it made on days without figures.</small> : null}</p>
    </li>
  );
}
export function JobLine({ j, s }: { j: JobRow; s: Stand }) {
  if (j.state === "visit") return <p className="plan">{j.visit_on && j.visit_on < s.today ? <><b>Visit was on {brief(j.visit_on)}.</b> <Link href={`/app/visits/${j.id}`}>Write down what was found</Link></> : <><b>Visit {brief(j.visit_on!)}</b>{j.visitor && `, ${j.visitor}`} <Link href={`/app/visits/${j.id}`}>Open the sheet</Link></>}</p>;
  if (j.state === "waiting") return <p className="plan"><b>On wait.</b> {j.why}</p>;
  if (j.state === "explained") return <p className="plan"><b>Explained.</b> {j.why}</p>;
  if (!s.back) return null;
  return <p className="plan">{s.back.ok === null ? `Repaired on ${brief(j.fixed_on!)}. It takes ${s.basis === "alone" ? "30 days" : "a week"} of figures to see if it worked.` : s.back.ok ? <><b>The repair worked.</b> It makes {pct(Math.min(1.2, s.back.level))} of normal since {brief(j.fixed_on!)}.</> : <><b>The repair did not bring it back.</b> It makes {pct(s.back.level)} of normal since {brief(j.fixed_on!)}.</>}</p>;
}
export function SeenLine({ seen }: { seen: Seen }) { return <>{seen.state === "silent" ? "No production or no data" : seen.level === null ? "No level yet" : `${pct(seen.level)} of ${seen.state === "weak" ? "what its size should give" : "normal"}`}{seen.lost && seen.lost.days > 0 ? `, ${kwh(seen.lost)} lost by then` : ""}</>; }
export const when = (d: string | null) => (d ? nice(d) : "no date");
