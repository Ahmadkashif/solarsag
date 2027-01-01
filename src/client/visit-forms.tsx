"use client";
import { useState } from "react";
import { CAUSES } from "@/product/words";
import { Area, Pick } from "./bits";
import { Field, Form } from "./form";
import { send } from "./send";

/** What to do about a drop: go, wait, or say why it is no fault. */
export function Decide({ site, tomorrow, id, state = "visit", why = "", on = "", visitor = "" }: { site: string; tomorrow: string; id?: string; state?: string; why?: string; on?: string; visitor?: string }) {
  const [what, setWhat] = useState(state);
  return (
    <Form button={what === "visit" ? id ? "Save the visit" : "Plan the visit" : what === "waiting" ? "Wait" : "Mark as explained"} action={async (v) => {
      const body = { state: what, why: v.why ?? "", visit_on: what === "visit" ? v.on : null, visitor: v.visitor ?? "" };
      if (id) { await send(`/api/visits/${id}`, body, "PATCH"); window.location.reload(); }
      else { const r = await send<{ visit: { id: string } }>("/api/visits", { site, ...body }); if (what === "visit") window.location.assign(`/app/visits/${r.visit.id}`); else window.location.reload(); }
    }}>
      <fieldset className="ways"><legend className="as-label">What will you do?</legend>{[["visit", "Visit"], ["waiting", "Wait and look again"], ["explained", "It is no fault"]].map(([k, l]) => <label key={k} className="tick"><input type="radio" name="what" value={k} checked={what === k} onChange={() => setWhat(k!)} />{l}</label>)}</fieldset>
      {what === "visit" && <div className="fields"><Field label="Day of the visit" name="on" type="date" defaultValue={on || tomorrow} /><Field label="Who goes" name="visitor" maxLength={80} required={false} defaultValue={visitor} /></div>}
      <Area key={what} label={what === "explained" ? "Why is it no fault?" : "Note"} name="why" maxLength={1000} required={what === "explained"} defaultValue={why} hint={what === "explained" ? "It stays quiet until output falls clearly further." : undefined} />
    </Form>
  );
}
export function WriteUp({ id, cause, found, fixed, today }: { id: string; cause: string; found: string; fixed: string; today: string }) {
  return (
    <Form button="Save what was found" action={async (v) => { await send(`/api/visits/${id}`, { state: "done", cause: v.cause, found: v.found, fixed_on: v.fixed || null }, "PATCH"); window.location.reload(); }}>
      <Pick label="What was it?" name="cause" first={cause} hint="This replaces our guess."><option value="">Choose</option>{CAUSES.map((c) => <option key={c}>{c}</option>)}</Pick>
      <Area label="What you saw, measured and did" name="found" maxLength={4000} rows={5} defaultValue={found} />
      <Field label="Working again since" name="fixed" type="date" max={fixed > today ? fixed : today} required={false} defaultValue={fixed} hint="Leave it empty if it isn't repaired. With a date, we check whether the output came back." />
    </Form>
  );
}
export function Photos({ id, photos }: { id: string; photos: string[] }) {
  return (
    <Form button="Add photo" action={async (_, f) => { const file = new FormData(f).get("file"); if (!(file instanceof File) || !file.size) throw new Error("Choose a photo first."); const one = new FormData(); one.set("file", file); const r = await send<{ file: { id: string } }>("/api/files", one); try { await send(`/api/visits/${id}`, { photos: [...photos, r.file.id] }, "PATCH"); } catch (e) { await send(`/api/files/${r.file.id}`, undefined, "DELETE").catch(() => {}); throw e; } window.location.reload(); }}>
      <Field label="Photo" name="file" type="file" accept="image/jpeg,image/png,image/webp" />
    </Form>
  );
}
export function MakeClaim({ site, job }: { site: string; job?: string }) {
  return <Form button="Draft a warranty claim" action={async () => { const r = await send<{ claim: { id: string } }>("/api/claims", { site, job: job ?? null }); window.location.assign(`/app/claims/${r.claim.id}`); }} />;
}
export function ClaimForm({ c }: { c: { id: string; addressed: string; part: string; serial: string; cause: string; ask: string } }) {
  return (
    <Form button="Save the claim" action={async (v) => { await send(`/api/claims/${c.id}`, { addressed: v.addressed, part: v.part, serial: v.serial, cause: v.cause, ask: v.ask }, "PATCH"); window.location.reload(); }}>
      <Field label="Who it goes to" name="addressed" maxLength={200} required={false} defaultValue={c.addressed} />
      <div className="fields"><Field label="Part you claim for" name="part" maxLength={200} required={false} defaultValue={c.part} /><Field label="Serial number" name="serial" maxLength={120} required={false} defaultValue={c.serial} /></div>
      <Area label="What you found on site" name="cause" maxLength={4000} rows={5} defaultValue={c.cause} hint="Only what you saw and measured. Our guess is never put here." />
      <Area label="What you ask for" name="ask" maxLength={1000} defaultValue={c.ask} />
    </Form>
  );
}
