import type { Metadata } from "next";
import { FirmForm } from "@/client/system-form";
import { firmOf } from "@/product/records";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "Firm" };
export default async function Page() { const f = firmOf(await pageWorkspace()); return <><h1>Your firm</h1><section className="sheet" aria-label="Firm"><FirmForm name={f.name} rate={f.rate} then={f.ready ? undefined : "/app"} /></section></>; }
