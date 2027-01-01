import type { Metadata } from "next";
import Link from "next/link";
import { ContactForm } from "@/client/contact";
import { env } from "@/server/env";
import { Site } from "../site";
export const metadata: Metadata = { title: "Contact", description: "Write to SolarSag with a question, or about an export we read wrong." };
export const dynamic = "force-dynamic";

export default function Page() {
  const to = env.named("CONTACT_EMAIL");
  return <Site><h1>Write to us</h1><div className="split wide-left"><section className="sheet" aria-label="Your message"><ContactForm /></section><div><h2>About an export</h2><p>Tell us which portal it is from, its column headings and what we read wrong. Please don&apos;t send the export itself.</p><h2>About your own panels</h2><p>If you are a homeowner, call the firm that looks after your system. We can&apos;t tell you whether it is safe, and please don&apos;t open anything.</p>{to && <p>You can also write to <a href={`mailto:${to}`}>{to}</a>.</p>}<p>The <Link href="/help">help page</Link> may already have the answer.</p></div></div></Site>;
}
