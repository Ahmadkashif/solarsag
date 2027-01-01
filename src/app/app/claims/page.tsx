import type { Metadata } from "next";
import Link from "next/link";
import type { ClaimFacts } from "@/product/fleet";
import { claims } from "@/product/records";
import { kwh, nice } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { dayOf } from "@/server/zone";
export const metadata: Metadata = { title: "Claims" };
export default async function Page() {
  const ws = await pageWorkspace(), all = claims(ws);
  return <><h1>Warranty claims</h1><p>A draft states what was measured. You add what was found on site, then send it to the maker yourself.</p>
    {all.length ? <ul className="quiet-list">{all.map((c) => { const f = JSON.parse(c.facts) as ClaimFacts; return <li key={c.id}><div><Link href={`/app/claims/${c.id}`}>{f.name}{c.part && `, ${c.part}`}</Link><p>{f.since ? `Low since ${nice(f.since)}. ` : ""}{f.lost && f.lost.days ? `${kwh(f.lost)} lost.` : ""}</p><small>{nice(dayOf(ws, c.created_at))}</small></div><span className={c.state === "final" ? "tag done" : "tag"}>{c.state === "final" ? "Finished" : "Draft"}</span></li>; })}</ul> : <p className="note">No claims yet. Open a system in the <Link href="/app">fleet</Link>, or a visit that was written up, and draft one there.</p>}</>;
}
