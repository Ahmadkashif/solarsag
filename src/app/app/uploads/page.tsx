import type { Metadata } from "next";
import Link from "next/link";
import { Remove } from "@/client/bits";
import { UploadImport } from "@/client/upload-import";
import { uploadRemoval } from "@/product/finished";
import { type Counts, headings, sites, uploads } from "@/product/records";
import { nice, plural } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { dayOf } from "@/server/zone";

export const metadata: Metadata = { title: "Uploads" };
export default async function Page({ searchParams }: { searchParams: Promise<{ added?: string }> }) {
  const ws = await pageWorkspace(), list = sites(ws), all = uploads(ws), { added } = await searchParams;
  return (
    <>
      <h1>Upload a monitoring export</h1>
      {added && <p className="note good" role="status">Added. <Link href="/app">See how the fleet stands</Link></p>}
      {list.length ? <UploadImport sites={list.map((s) => ({ id: s.id, name: s.name }))} known={headings(ws).map((h) => ({ plain: h.plain, site: h.site_id, part: h.part }))} /> : <p className="note"><Link href="/app/systems/import">Add your systems first</Link>, so we know which roof each figure belongs to.</p>}
      {all.length > 0 && <section aria-labelledby="had"><h2 id="had">Already here</h2><ul className="quiet-list">{all.map((u) => { const c = JSON.parse(u.counts) as Counts; return <li key={u.id}><div><b>{u.file_name}</b><p>{plural(c.systems, "system")}, {nice(u.from_day)} to {nice(u.to_day)}. {plural(c.days, "daily figure")}{c.blank ? `, ${c.blank.toLocaleString("en-US")} missing` : ""}{c.left ? `, ${plural(c.left, "row")} left out` : ""}.</p><small>{u.added_by}, {nice(dayOf(ws, u.created_at))}</small></div><Remove path={`/api/uploads/${u.id}`} can={uploadRemoval(ws, u)}>Delete</Remove></li>; })}</ul></section>}
    </>
  );
}
