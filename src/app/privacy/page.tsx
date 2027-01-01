import type { Metadata } from "next";
import { Site } from "../site";
export const metadata: Metadata = { title: "Privacy", description: "What SolarSag keeps, why, and how to delete it." };
// DRAFT: needs a lawyer's review before launch. See STATUS.md.
export default function Page() {
  return <Site narrow><h1>Privacy</h1>
    <h2>What we keep</h2><p>Your account: name, email and a scrambled password. Your fleet: system names, towns or addresses, ZIP codes, sizes, equipment, the exports you add, visits, photos and claims. A history of who changed what. If you write to us, your name, email and message.</p>
    <h2>Your customers</h2><p>Energy figures can show when a home is empty, so treat them as private. A job number works as well as an owner&apos;s name. Leave phone numbers and emails out: we have no field for them and don&apos;t need them. We keep each export as you gave it, so delete columns you don&apos;t want us to hold.</p>
    <h2>Who sees it</h2><p>The people in your workspace. Exports are read on your own computer and on our server, and are not sent to another company. A ZIP code is looked up on our own server, not on the web. We do not sell data, show it to makers, utilities or other firms, compare other firms&apos; systems with yours, or train models on it.</p>
    <h2>Cookies</h2><p>We set cookies only to keep you signed in. There is no tracking.</p>
    <h2>Deleting</h2><p>You can delete an export, a system, a workspace or your account at any time. Sample workspaces are deleted after 24 hours. Backups may hold deleted records for a time.</p></Site>;
}
