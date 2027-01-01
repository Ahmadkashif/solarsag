import type { Metadata } from "next";
import Link from "next/link";
import { product } from "@config";
import { Site } from "../site";
export const metadata: Metadata = { title: "Pricing", description: "From $39 a month for 50 home solar systems, after 14 free days. Under a dollar for each system, with no yearly contract." };
const n = (x: number) => x.toLocaleString("en-US"), FOR: Record<string, string> = { van: "One van, or the first systems you took over from someone else.", crew: "A service desk with a few people on the road.", yard: "A firm that looks after several towns." };
export default function Page() {
  const L = (p: { limits: object }) => p.limits as Record<string, number>, free = L(product.trial);
  return (
    <Site>
      <h1>Under a dollar for each roof</h1><p className="lead">Every plan does everything. They differ in how many systems they watch.</p>
      <div className="scroll sheet" tabIndex={0} role="region" aria-label="Plans"><table className="plans"><thead><tr><th scope="col">Plan</th><th scope="col" className="n">A month</th><th scope="col" className="n">Systems</th><th scope="col" className="n">Each</th><th scope="col" className="n">People</th><th scope="col" className="n">Files kept</th></tr></thead>
        <tbody><tr><th scope="row">First {product.trialDays} days<small>Free, without a card.</small></th><td className="n">$0</td><td className="n">{free.systems}</td><td className="n">$0</td><td className="n">{free.members}</td><td className="n">{n(free.storageMb!)} MB</td></tr>
          {product.plans.map((p) => <tr key={p.id}><th scope="row">{p.name}<small>{FOR[p.id]}</small></th><td className="n"><b>${p.monthly}</b></td><td className="n">{n(L(p).systems!)}</td><td className="n">${(p.monthly / L(p).systems!).toFixed(2)}</td><td className="n">{L(p).members}</td><td className="n">{L(p).storageMb! >= 1000 ? `${L(p).storageMb! / 1000} GB` : `${L(p).storageMb} MB`}</td></tr>)}</tbody></table></div>
      <p><Link className="button" href="/sign-up">Create account</Link></p>
      <div className="split even"><section><h2>Is it worth it for you?</h2><p>Take a roof that makes 900 kWh in a summer month. If it loses a third, that is 300 kWh, or $51 at $0.17 for a kWh, every month, for the owner. For you it is a visit you can bill, a claim inside the warranty, or a customer who hears it from you first. If your fleet is fine, you will see that in the free days and need not pay.</p></section>
      <section><h2>When the free days end</h2><p>You can still read, download and delete everything. You need a plan to add or change anything. Pay by the month and cancel in any month.</p><h2>More than {n(Math.max(...product.plans.map((p) => L(p).systems!)))} systems?</h2><p><Link prefetch={false} href="/contact">Write to us</Link>. A workspace has not been tested beyond that size, and we would rather say so.</p></section></div>
    </Site>
  );
}
