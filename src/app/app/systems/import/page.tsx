import type { Metadata } from "next";
import Link from "next/link";
import { SystemsImport } from "@/client/systems-import";
import { sites } from "@/product/records";
import { zipsKnown } from "@/product/zips";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "Add systems from a list" };
export default async function Page() { const ws = await pageWorkspace(), zips = zipsKnown(); return <><p className="back"><Link href="/app/systems">Systems</Link></p><h1>Add systems from a list</h1><p>Each needs a name, a ZIP code and a panel size. Tilt, direction and the install date help, but can wait.{!zips && " If we don't know where a ZIP code is, you give its latitude and longitude once."}</p><SystemsImport zips={zips} known={[...new Set(sites(ws).map((s) => s.zip.slice(0, 5)).filter(Boolean))]} /></>; }
