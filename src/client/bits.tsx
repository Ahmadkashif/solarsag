"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { Do } from "./account-forms";
import { send } from "./send";

/** The button to delete, or whom to ask when only an owner can. */
export function Remove({ children, path, can, then }: { children: string; path: string; can: { blocked: string | null; ask: string }; then?: string }) {
  return can.blocked ? <small className="kept-by">{can.blocked}</small> : <Do path={path} method="DELETE" confirm={can.ask} then={then}>{children}</Do>;
}
export function Tabs({ items, label }: { items: [string, string, string?][]; label: string }) {
  const at = usePathname(), own = [...items].sort((a, b) => b[0].length - a[0].length).find(([h]) => at === h || (h !== "/app" && at.startsWith(`${h}/`)))?.[0];
  const nav = useRef<HTMLElement>(null);
  // On a phone the row of tabs scrolls: keep the open one in view.
  useEffect(() => { const n = nav.current, a = n?.querySelector<HTMLElement>("[aria-current]"), box = n?.parentElement; for (const x of [n, box]) if (a && x && x.scrollWidth > x.clientWidth) x.scrollLeft += a.getBoundingClientRect().right - x.getBoundingClientRect().right + 24; }, [own]);
  return <nav aria-label={label} ref={nav}>{items.map(([href, name, mark]) => <Link key={href} href={href} aria-current={own === href ? "page" : undefined}>{name}{mark && <span className="count">{mark}</span>}</Link>)}</nav>;
}
export function Pick({ label, name, value, set, children, hint, first }: { label: string; name?: string; value?: string; first?: string; set?: (v: string) => void; children: ReactNode; hint?: string }) {
  const id = useId();
  return <p data-part="field"><label htmlFor={id}>{label}</label><select id={id} name={name} value={value} defaultValue={first} onChange={set && ((e) => set(e.target.value))} aria-describedby={hint ? `${id}-h` : undefined}>{children}</select>{hint && <small id={`${id}-h`}>{hint}</small>}</p>;
}
export function Area({ label, hint, ...x }: { label: string; hint?: string } & React.ComponentProps<"textarea">) {
  const id = useId();
  return <p data-part="field"><label htmlFor={id}>{label}</label><textarea id={id} rows={3} aria-describedby={hint ? `${id}-h` : undefined} {...x} />{hint && <small id={`${id}-h`}>{hint}</small>}</p>;
}
/** One button for one change, then the page shows the new state. */
export function Act({ children, path, body, method = "PATCH", quiet = true, of }: { children: string; path: string; body?: unknown; method?: string; quiet?: boolean; of?: string }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  return (
    <span data-part="act">
      <button type="button" className={quiet ? "quiet" : undefined} aria-label={of && `${children}, ${of}`} disabled={busy} onClick={async () => { setBusy(true); setError(""); try { await send(path, body, method); window.location.reload(); } catch (e) { setError((e as Error).message); setBusy(false); } }}>{children}</button>
      <span role="alert">{error}</span>
    </span>
  );
}
/** "7.6" or "": a number, or nothing when the box is empty. */
export function number(text: string | undefined, what: string): number | null {
  const t = (text ?? "").trim().replace(/[$,°\s]|kw$/gi, ""); if (!t) return null;
  if (!/^-?\d+(\.\d+)?$|^-?\.\d+$/.test(t)) throw new Error(`${what}: give a number.`);
  return Number(t);
}
/** Dollars for a kWh, kept in tenths of a cent. */
export const rateOf = (text: string | undefined) => { const n = number(text, "Value of a kWh"); return n === null ? null : Math.round(n * 1000); };
