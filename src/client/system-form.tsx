"use client";
import { number, Area, Pick as Choose, rateOf } from "./bits";
import { spot } from "@/product/spot";
import { Field, Form } from "./form";
import { send } from "./send";

export type SystemIn = { id: string; name: string; place: string; zip: string; lat: number; lon: number; kw: number; tilt: number | null; azimuth: number | null; installed: string | null; equipment: string; rate: number | null; note: string };
const t = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v));
export type Known = Pick<SystemIn, "id" | "name" | "zip" | "lat" | "lon">;
export function FindSpot() { return <details><summary>How to find latitude and longitude</summary><p>Open any map website and find the house. Right-click it, or press and hold on a phone. The map shows two figures, such as 38.6, -100.9. Copy them as they are. Two digits after each point are enough: that is within a mile.</p></details>; }
/** Adds a system, or changes the one given. `zips`: this server knows where ZIP codes are. `known`: systems whose place can be copied. */
export function SystemForm({ s, zips, known = [] }: { s?: SystemIn; zips: boolean; known?: Known[] }) {
  const where = <>
    <Field label="Latitude and longitude" name="spot" required={false} maxLength={60} defaultValue={s ? `${s.lat}, ${s.lon}` : ""} hint={zips ? "Only if there is no ZIP code." : "Such as 38.6, -100.9. Used to find the sun and the neighbors."} />
    {!s && known.length > 0 && <Choose label="Or the same place as" name="like" first=""><option value="">Choose a system</option>{known.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}</Choose>}
  </>;
  return (
    <Form button={s ? "Save system" : "Add system"} className="fields-form" action={async (v) => {
      const kw = number(v.kw, "Panel size"); if (kw === null) throw new Error("Panel size: give the size in kW.");
      const like = known.find((k) => k.id === v.like), at = spot(v.spot!) ?? like;
      const body = { name: v.name, place: v.place, zip: v.zip!.trim() || (at === like && like?.zip) || "", lat: at?.lat ?? null, lon: at?.lon ?? null, kw, tilt: number(v.tilt, "Tilt"), azimuth: number(v.azimuth, "Direction"), installed: v.installed || null, equipment: v.equipment, rate: rateOf(v.rate), note: v.note };
      if (s) { await send(`/api/systems/${s.id}`, body, "PATCH"); window.location.reload(); }
      else { const got = await send<{ systems: { id: string }[] }>("/api/systems", { systems: [body] }); window.location.assign(`/app/systems/${got.systems[0]!.id}`); }
    }}>
      <div className="fields">
        <Field label="Name" name="name" maxLength={120} defaultValue={s?.name} hint="The owner's name or your job number." />
        <Field label="ZIP code" name="zip" inputMode="numeric" maxLength={10} required={false} defaultValue={s?.zip} hint={zips ? "Used to find the sun and the neighbors." : "Systems with the same ZIP code get the same place."} />
        <Field label="Panel size, kW" name="kw" inputMode="decimal" defaultValue={t(s?.kw)} />
        <Field label="Address or town" name="place" required={false} maxLength={160} defaultValue={s?.place} />
        {!zips && where}
      </div>
      {!zips && <FindSpot />}
      <details open={!!s}><summary>More about this roof</summary><div className="fields">
        <Field label="Tilt, degrees" name="tilt" inputMode="decimal" required={false} defaultValue={t(s?.tilt)} hint="Leave it empty if you don't know." />
        <Field label="Direction, degrees" name="azimuth" inputMode="decimal" required={false} defaultValue={t(s?.azimuth)} hint="180 faces south, 90 east, 270 west." />
        <Field label="Installed on" name="installed" type="date" required={false} defaultValue={s?.installed ?? ""} />
        <Field label="Value of a kWh, $" name="rate" inputMode="decimal" required={false} defaultValue={s?.rate ? String(s.rate / 1000) : ""} hint="If it differs from your usual figure." />
        {zips && where}
      </div>
      {zips && <FindSpot />}
      <Field label="Equipment" name="equipment" required={false} maxLength={200} defaultValue={s?.equipment} />
      <Area label="Notes" name="note" maxLength={2000} defaultValue={s?.note} /></details>
    </Form>
  );
}
export function FirmForm({ name, rate, then }: { name: string; rate: number; then?: string }) {
  return (
    <Form button="Save" action={async (v) => { const r = rateOf(v.rate); if (r === null) throw new Error("Give the value of a kWh, such as 0.16."); await send("/api/firm", { name: v.name, rate: r }, "PUT"); if (then) { window.location.assign(then); return; } return "Saved."; }}>
      <Field label="Your firm's name" name="name" maxLength={120} defaultValue={name} hint="Printed on visit sheets and claims." />
      <Field label="What a kWh is worth to your owners, $" name="rate" inputMode="decimal" defaultValue={String(rate / 1000)} hint="Used to turn lost kWh into money. You can set another figure for one system." />
    </Form>
  );
}
