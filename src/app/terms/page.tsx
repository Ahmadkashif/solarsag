import type { Metadata } from "next";
import { Site } from "../site";
export const metadata: Metadata = { title: "Terms", description: "The terms for using SolarSag." };
// DRAFT: needs a lawyer's review before launch. See STATUS.md.
export default function Page() {
  return <Site narrow><h1>Terms</h1>
    <h2>The service</h2><p>SolarSag estimates which solar systems make less energy than usual, from the figures you give it. It misses some faults and flags some healthy systems. The likely reason is a guess that a trained person must check on site.</p>
    <h2>Safety</h2><p>SolarSag does not inspect equipment and never says that a system is safe. It is for firms with trained people, not for homeowners. You are responsible for safe work, permits, licenses and the rules where you are.</p>
    <h2>Loss and claims</h2><p>Lost energy and money are estimates, given as a range. A claim is a draft until you complete it. You decide what to send, and you are responsible for what it says.</p>
    <h2>Makers and utilities</h2><p>SolarSag is not connected to, or approved by, any maker of inverters or panels, any monitoring portal or any utility.</p>
    <h2>Your records</h2><p>They stay yours. You confirm that you may add the exports and photos you upload.</p>
    <h2>Paying</h2><p>Plans are paid by the month and renew until you cancel. After you cancel you can still read and export your records.</p>
    <h2>Fair use</h2><p>Do not share accounts, try to reach other workspaces, or put the service under needless load.</p>
    <h2>If something goes wrong</h2><p>We work to keep the service running and your records safe, but we cannot promise that it never fails. Keep your own exports.</p></Site>;
}
