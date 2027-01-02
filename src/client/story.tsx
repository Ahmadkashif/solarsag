"use client";
import { useEffect, useRef, useState } from "react";
import { brief, nice } from "@/product/words";

type Week = { day: string; made: number | null; normal: number | null };
/** Two lines on one scale: what the roof made each day of a week, and what it should have. */
export function Story({ weeks: every, since, good }: { weeks: Week[]; since: string | null; good?: boolean }) {
  const [at, setAt] = useState<number | null>(null), [W, setW] = useState(1040), box = useRef<HTMLDivElement>(null);
  useEffect(() => { const see = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e!.contentRect.width)))); see.observe(box.current!); return () => see.disconnect(); }, []);
  // A phone shows the last half year or so, with the start of the drop in view. The table has every week.
  const began = since ? every.findIndex((w) => w.day >= since) : -1, weeks = W < 560 ? every.slice(Math.min(Math.max(0, every.length - 28), began <= 0 ? every.length : Math.max(0, began - 8))) : every;
  const H = W < 560 ? 230 : 300, L = 40, R = 12, T = 26, B = 28, top = Math.max(1, ...weeks.flatMap((w) => [w.made ?? 0, w.normal ?? 0])) * 1.06, step = [1, 2, 5, 10, 20, 50, 100, 200].find((s) => top / s <= 5) ?? 500;
  const x = (i: number) => L + (i / Math.max(1, weeks.length - 1)) * (W - L - R), y = (v: number) => T + (1 - v / top) * (H - T - B);
  const line = (k: "made" | "normal") => { let up = true; return weeks.map((w, i) => { const v = w[k]; if (v === null) { up = true; return ""; } const s = `${up ? "M" : "L"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`; up = false; return s; }).join(""); };
  const from = since ? weeks.findIndex((w) => w.day >= since) : -1, gap = from < 0 ? [] : weeks.map((w, i) => ({ ...w, i })).filter((w) => w.i >= Math.max(0, from - 1) && w.made !== null && w.normal !== null);
  // A drop older than the chart has no place on it, so its day is given with the year and without a line.
  const older = from === 0 && Date.parse(weeks[0]!.day) - Date.parse(since!) > 7 * 864e5;
  const w = at === null ? null : weeks[at]!, marks = weeks.map((k, i) => ({ i, m: k.day.slice(0, 7) })).filter((k, i, a) => !i || a[i - 1]!.m !== k.m).filter((_, i) => i % (W < 560 ? (weeks.length > 36 ? 4 : 2) : 3) === 1);
  return (
    <figure className="story">
      <figcaption><span className="k-normal">Normal</span> <span className="k-made">{good ? "Its good days" : "Made"}</span> <small>kWh a day, each point is a week</small></figcaption>
      <div className="plot" ref={box}>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Output against normal over ${weeks.length} weeks${since ? `. The drop began about ${nice(since)}` : ""}. The table below has every figure.`} onPointerMove={(e) => { const b = e.currentTarget.getBoundingClientRect(), i = Math.round(((e.clientX - b.left) / b.width * W - L) / (W - L - R) * (weeks.length - 1)); setAt(Math.min(weeks.length - 1, Math.max(0, i))); }} onPointerLeave={() => setAt(null)}>
          {Array.from({ length: Math.floor(top / step) + 1 }, (_, i) => <g key={i}><path className="grid" d={`M${L} ${y(i * step)}H${W - R}`} /><text x={L - 7} y={y(i * step) + 4} textAnchor="end">{i * step}</text></g>)}
          {marks.map((m) => <text key={m.i} x={Math.min(x(m.i), W - 24)} y={H - 8} textAnchor="middle">{new Date(`${weeks[m.i]!.day}T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", year: "2-digit" }).replace(" ", " ’")}</text>)}
          {gap.length > 1 && <path className="gap" d={`M${gap.map((g) => `${x(g.i)} ${y(g.normal!)}`).join("L")}L${[...gap].reverse().map((g) => `${x(g.i)} ${y(Math.min(g.made!, g.normal!))}`).join("L")}Z`} />}
          <path className="normal" d={line("normal")} /><path className="made" d={line("made")} />
          {from >= 0 && <g>{!older && <path className="began" d={`M${x(from)} ${T - 4}V${H - B}`} />}<text className="began-say" x={x(from) + (x(from) > W * 0.6 ? -7 : 7)} y={T - 10} textAnchor={x(from) > W * 0.6 ? "end" : "start"}>Began about {older ? nice(since) : brief(since!)}</text></g>}
          {w && <g><path className="cross" d={`M${x(at!)} ${T}V${H - B}`} />{w.normal !== null && <circle className="d-normal" cx={x(at!)} cy={y(w.normal)} r="5" />}{w.made !== null && <circle className="d-made" cx={x(at!)} cy={y(w.made)} r="5" />}</g>}
        </svg>
        {w && <p className="tip" style={x(at!) > W / 2 ? { right: `${100 - x(at!) / W * 100 + 2}%` } : { left: `${x(at!) / W * 100 + 2}%` }}><b>Week to {brief(w.day)}</b><br />{good ? "Good days" : "Made"} {w.made === null ? "no figure" : `${w.made.toFixed(1)} kWh a day`}<br />Normal {w.normal === null ? "not known" : `${w.normal.toFixed(1)} kWh a day`}</p>}
      </div>
      <details><summary>The same as a table</summary><div className="scroll tall" tabIndex={0} role="region" aria-label="Weeks"><table><thead><tr><th scope="col">Week to</th><th scope="col" className="n">{good ? "Good days, kWh" : "Made, kWh a day"}</th><th scope="col" className="n">Normal</th></tr></thead><tbody>{[...every].reverse().map((k) => <tr key={k.day}><th scope="row">{nice(k.day)}</th><td className="n">{k.made?.toFixed(1) ?? "no figure"}</td><td className="n">{k.normal?.toFixed(1) ?? ""}</td></tr>)}</tbody></table></div></details>
    </figure>
  );
}
