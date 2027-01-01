import Link from "next/link";
import type { ReactNode } from "react";
import { Do } from "@/client/account-forms";
import { Tabs } from "@/client/bits";
import { Menu } from "@/client/menu";
import { nice } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { standing } from "@/server/plans";
import { Brand } from "../brand";
import { dayOf } from "@/server/zone";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const ws = await pageWorkspace(), { state, trialEndsAt, billing } = standing(ws.id);
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="top"><div>
        <Brand href="/app" />
        <Menu id="more"><div className="end"><Tabs label="More" items={[["/app/uploads", "Uploads"], ["/app/firm", "Firm"], ["/app/settings", "Workspace"], ...(ws.sample ? [] : [["/app/account", "Account"] as [string, string]])]} />
          {!ws.sample && <Do path="/api/auth/sign-out" then="/">Sign out</Do>}</div></Menu>
      </div></header>
      <div className="tabs"><div><Tabs label="Main" items={[["/app", "Fleet"], ["/app/visits", "Visits"], ["/app/claims", "Claims"], ["/app/systems", "Systems"]]} /></div></div>
      {state === "sample" && <p role="note" className="banner"><span>These systems, names and places are made up. The sample is deleted after 24 hours. <Link href="/sign-up">Create an account to use your own</Link></span></p>}
      {state === "trial" && billing && <p role="note" className="banner"><span>Free trial until {nice(dayOf(ws, trialEndsAt))}. <Link href="/app/settings#plan">See plans</Link></span></p>}
      {state === "ended" && <p role="note" className="banner"><span>Your free trial has ended. You can read and export everything. <Link href="/app/settings#plan">Choose a plan to make changes</Link></span></p>}
      <main id="main">{children}</main>
    </>
  );
}
