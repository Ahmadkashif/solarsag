import { FAULT, type View } from "./results";
/** How often each fault is found: ours against the year-ago rule that raises somewhat fewer flags. */
export function Found({ view, rows }: { view: View; rows: string[] }) {
  return (
    <figure className="found">
      <figcaption><span className="k-ours">SolarSag</span><span className="k-year">Under 60% of the same month last year</span></figcaption>
      <ul>{rows.map((k) => { const f = view.faults[k]!, a = f.found, b = f.year[2]!; return <li key={k}><span className="what">{FAULT[k]}</span><span className="track" aria-hidden="true"><i className="span" style={{ left: `${Math.min(a, b)}%`, width: `${Math.abs(a - b)}%` }} /><i className="year" style={{ left: `${b}%` }} /><i className="ours" style={{ left: `${a}%` }} /></span><span className="fig"><span className="hide">SolarSag finds </span><b>{a}%</b><span className="hide">, the year-ago rule </span><span aria-hidden="true"> / </span>{b}%</span></li>; })}</ul>
    </figure>
  );
}
