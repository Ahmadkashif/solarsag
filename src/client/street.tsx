"use client";
import { type ReactNode, useEffect, useRef, useState } from "react";
import all from "@/app/street.json";
import { brief, kwh, pct, REASONS } from "@/product/words";

type Day = { sun: number; made: (number | null)[]; state: string; level: number | null; since: number | null; reason: string | null; low: number; high: number };
type Kind = keyof typeof all;
const KW = [7.2, 5.8, 8, 6.4, 7.6], KINDS: [Kind, string][] = [["string", "A string goes out"], ["tree", "A tree grows"], ["inverter", "The inverter stops"], ["internet", "The internet drops"], ["street", "The whole street goes down"]];
const date = (d: number) => new Date(Date.UTC(2026, 4, 20 + d)).toISOString().slice(0, 10), days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;
/** The first day on which there is something to say, and a few more. */
const goal = (k: Kind) => { const i = (all[k] as Day[]).findIndex((d) => d.state !== "fine"); return Math.min(45, i + (k === "tree" || k === "string" ? 3 : 4)); };
const WALL = ["#fff", "#f6dfae", "#fdfdfb", "#dbe7cf", "#ecd0c6"], ROOF = ["#7b5f70", "#6b5562", "#8a6a5c", "#705a78", "#6b5562"];

function zeros(k: Kind, d: number) { return k === "string" || k === "tree" ? "Nothing. The house still makes some power." : d < 2 ? "Nothing yet." : k === "street" ? "Five alerts. “No production” at houses 1, 2, 3, 4 and 5." : "“No production” at house 3."; }
function ours(k: Kind, d: number, x: Day): [string, string] {
  if (x.state === "area") return ["The whole street is down.", "Ask the utility about a power cut before you send anyone."];
  if (x.state === "silent") return ["House 3: no production or no data. Check the connection first.", k === "internet" ? "The export has no figures for these days, so the roof may be working." : `The export says 0 for ${days(d - (x.since ?? 0) + 1)}. If the connection is fine, it is a real stop.`];
  if (x.state === "low") return [`House 3 makes ${pct(x.level!)} of normal, since about ${brief(date(x.since!))}.`, `${REASONS[x.reason as "part"].name}, most likely. Lost so far: ${kwh(x)}.`];
  return ["Nothing yet.", d < 3 ? "Every roof keeps up with its neighbors." : k === "string" || k === "tree" ? `House 3 is at ${pct(x.level ?? 1)} of normal over three weeks. We wait until that can't be the weather.` : "Two or three days have to pass first."];
}

/** The street on the home page. Every answer was worked out by the product's own engine and saved. */
export function Street({ start }: { start: ReactNode }) {
  const [kind, setKind] = useState<Kind>("string"), [day, setDay] = useState(goal("string")), run = useRef(0);
  useEffect(() => () => cancelAnimationFrame(run.current), []);
  const pick = (k: Kind) => {
    cancelAnimationFrame(run.current); setKind(k); const end = goal(k); if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setDay(end); return; }
    const t0 = performance.now(), go = (t: number) => { const p = Math.min(1, (t - t0) / 1600); setDay(Math.round(end * p)); if (p < 1) run.current = requestAnimationFrame(go); }; setDay(0); run.current = requestAnimationFrame(go);
  };
  const x = (all[kind] as Day[])[day]!, near = [0, 1, 3, 4].map((i) => (x.made[i] ?? 0) / KW[i]!), usual = Math.max(...near) > 0.05 ? near.reduce((a, b) => a + b, 0) / 4 : 4.5 * x.sun, share = x.made.map((m, i) => (m === null ? null : Math.min(1.08, m / (usual * KW[i]!)))), [head, more] = ours(kind, day, x), top = 104;
  return (
    <section className="street" style={{ "--sun-now": x.sun } as React.CSSProperties}>
      <svg className="orb" viewBox="0 0 300 190" aria-hidden="true"><circle className="sun" cx="165" cy="84" r="62" /><g className="cloud"><ellipse cx="150" cy="140" rx="118" ry="34" /><ellipse cx="196" cy="112" rx="66" ry="48" /><ellipse cx="104" cy="120" rx="50" ry="36" /></g></svg>
      <div className="say"><h1>Which roofs make less than they should?</h1><p className="lead">Upload the exports from your monitoring portals. SolarSag compares every home system with its neighbors, says which one sags, since when and why it may be, and gets the visit or the warranty claim ready.</p>{start}</div>
      <svg className="scene" viewBox="0 50 1200 350" preserveAspectRatio="xMidYMax slice" role="img" aria-label={`A street of five houses with solar panels on ${brief(date(day))}. A wire over each house shows what it made that day against normal: ${share.map((s, i) => `house ${i + 1} ${s === null ? "no figure" : pct(s)}`).join(", ")}.`}>
        <path className="hill" d="M0 330Q200 268 430 310T860 296T1200 318V400H0Z" /><path className="lawn" d="M0 346H1200V400H0Z" /><path className="road" d="M0 378H1200V400H0Z" />
        <path className="full" d={`M0 ${top}H1200`} />
        {[0, 1, 2, 3, 4].map((i) => { const l = 240 * i, c = l + 120, s = share[i]!, off = s === null, bad = off || s < 0.8, dip = top + (off ? 1 : Math.max(0, 1 - s)) * 178 + 5; return (
          <g key={i} className={bad ? "home bad" : "home"}>
            {kind === "tree" && i === 2 && <g className="tree" style={{ transform: `translate(${c + 84}px, 352px) scale(${0.5 + 0.5 * Math.min(1, day / 25)})` }}><path d="M-6 0V-70H6V0Z" fill="#7a5a43" /><circle cy="-104" r="50" fill="#5e8c3a" /><circle cx="-30" cy="-78" r="32" fill="#6d9c46" /><circle cx="30" cy="-82" r="34" fill="#527d31" /></g>}
            <path d={`M${c - 74} 278H${c + 74}V352H${c - 74}Z`} fill={WALL[i]} /><path d={`M${c - 90} 280L${c - 58} 214H${c + 58}L${c + 90} 280Z`} fill={ROOF[i]} />
            <g className="panels">{[0, 1, 2, 3, 4, 5].map((k) => { const col = k % 3, row = k > 2 ? 1 : 0, y0 = 221 + row * 27, y1 = y0 + 24, at = (y: number, u: number) => c + (u - 1.5) * (30 + (y - 214) * 0.2), out = i === 2 && kind === "string" && day > 0 && col === 2; return <path key={k} className={out ? "dead" : undefined} d={`M${at(y0, col) + 1.5} ${y0}H${at(y0, col + 1) - 1.5}L${at(y1, col + 1) - 1.5} ${y1}H${at(y1, col) + 1.5}Z`} />; })}</g>
            <path d={`M${c - 12} 352V312H${c + 12}V352Z`} fill={ROOF[i]} /><path className="glass" d={`M${c - 56} 298h26v24h-26ZM${c + 30} 298h26v24h-26Z`} />
            <path className="wire" style={{ d: `path("M${l} ${top}Q${c} ${2 * dip - top} ${l + 240} ${top}")` } as React.CSSProperties} d={`M${l} ${top}Q${c} ${2 * dip - top} ${l + 240} ${top}`} strokeDasharray={off ? "3 11" : undefined} />
            <text x={c} y={top - 12} textAnchor="middle">{off ? "no figure" : pct(s)}</text>
          </g>); })}
        {[0, 240, 480, 720, 960, 1200].map((p) => <path key={p} className="pole" d={`M${p} 352V${top - 12}M${p - 15} ${top}H${p + 15}`} />)}
      </svg>
      <div className="play"><div>
        <fieldset className="chips"><legend>What goes wrong at the middle house?</legend>{KINDS.map(([k, l]) => <label key={k}><input type="radio" name="wrong" checked={kind === k} onChange={() => pick(k)} />{l}</label>)}</fieldset>
        <p className="day"><label htmlFor="day">{day ? `${days(day)} later, ${brief(date(day))}` : `${brief(date(0))}, the day it begins`}</label><input id="day" type="range" min={0} max={45} value={day} onChange={(e) => { cancelAnimationFrame(run.current); setDay(+e.target.value); }} /></p>
        <div className="two" aria-live="polite"><div><h2>An alert for zeros says</h2><p>{zeros(kind, day)}</p></div><div className="ours"><h2>SolarSag says</h2><p><b>{head}</b> {more}</p></div></div>
      </div></div>
    </section>
  );
}
