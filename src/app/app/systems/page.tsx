import type { Metadata } from "next";
import Link from "next/link";
import { SystemForm } from "@/client/system-form";
import { fleet } from "@/product/fleet";
import { nice, plural } from "@/product/words";
import { zipsKnown } from "@/product/zips";
import { iso } from "@/engine/days";
import { pageWorkspace } from "@/server/page";
import { usage } from "@/server/plans";

export const metadata: Metadata = { title: "Systems" };
export default async function Page() {
  const ws = await pageWorkspace(), f = fleet(ws), room = usage(ws.id).find((u) => u.name === "systems");
  return (
    <>
      <div className="row apart"><h1>Systems</h1><Link className="button quiet" href="/app/systems/import">Add from a list</Link></div>
      <details className="sheet" open={!f.stands.length}><summary>Add one system</summary><SystemForm zips={zipsKnown()} known={f.stands.map(({ site: { id, name, zip, lat, lon } }) => ({ id, name, zip, lat, lon }))} /></details>
      {f.stands.length > 0 && <div className="sheet scroll" tabIndex={0} role="region" aria-label="Your systems"><table className="own"><thead><tr><th scope="col">System</th><th scope="col" className="n">Size</th><th scope="col">Equipment</th><th scope="col">Figures to</th></tr></thead><tbody>{f.stands.map((s) => <tr key={s.site.id}><th scope="row"><Link href={`/app/systems/${s.site.id}`}>{s.site.name}</Link><br /><small>{[s.site.place, s.site.zip].filter(Boolean).join(", ")}</small></th><td className="n">{s.site.kw} kW</td><td>{s.site.equipment}</td><td>{s.end ? nice(iso(s.end)) : "none yet"}</td></tr>)}</tbody></table></div>}
      {room && <p><small>{plural(f.stands.length, "system")} of {room.max} in your plan.</small></p>}
    </>
  );
}
