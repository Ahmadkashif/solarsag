import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { iso, num } from "../engine/days.ts";
import { openFile, textOf } from "../engine/read/open.ts";
import { plainName, take, type Layout } from "../engine/read/output.ts";
import { CannotRead } from "../engine/read/sheet.ts";
import { db } from "../server/db.ts";
import { Oops } from "../server/errors.ts";
import { deleteFile, getFile, saveFile } from "../server/files.ts";
import { assertRoom } from "../server/plans.ts";
import type { Scoped } from "../server/scoped.ts";
import type { Role } from "../server/workspace.ts";
import { today } from "../server/zone.ts";
import { lastDayAt } from "./clock.ts";
import { assertFree, assertPhotosStay, claimRemoval, dropPhotos, keepVersion, siteRemoval, uploadRemoval, type Version, visitRemoval } from "./finished.ts";
import { CAUSES } from "./words.ts";
import { zip5 } from "./spot.ts";
import { zipPlace } from "./zips.ts";

/** What the functions here need to know about who is asking. */
export type Where = { id: string; data: Scoped; userId: string | null; userName: string };
/** Changing or deleting finished work also needs the role. */
type Who = Where & { role: Role };
export const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && iso(num(s)) === s;
const Day = z.string().refine(isDay, "Give a full date.");
const Text = (max: number) => z.string().trim().max(max);

// The firm
export const FirmShape = z.object({ name: Text(120).min(1, "Give your firm's name."), rate: z.number().int().min(10, "Give the value of a kWh, such as 0.16.").max(2000, "That is over $2 for a kWh.") });
export type Firm = z.infer<typeof FirmShape>;
export function firmOf(ws: Pick<Where, "data">): Firm & { ready: boolean } { const f = ws.data.list<Firm>("firm")[0]; return f ? { name: f.name, rate: f.rate, ready: true } : { name: "", rate: 160, ready: false }; }
export function saveFirm(ws: Where, v: Firm) { const old = ws.data.list<{ id: string }>("firm")[0]; return old ? ws.data.update("firm", old.id, v) : ws.data.insert("firm", v); }

// Systems
const siteFields = {
  name: Text(120).min(1, "Give the system a name."), place: Text(160), zip: Text(10).regex(/^(\d{5}(-\d{4})?)?$/, "A ZIP code has five digits."),
  lat: z.number().min(-66, "Latitude is between -66 and 66.").max(66, "Latitude is between -66 and 66.").nullable(), lon: z.number().min(-180, "Longitude is between -180 and 180.").max(180, "Longitude is between -180 and 180.").nullable(),
  kw: z.number().min(0.3, "Give the panel size in kW, such as 6.4.").max(100, "This version is for roofs up to 100 kW."),
  tilt: z.number().min(0, "Tilt is from 0 to 90 degrees.").max(90, "Tilt is from 0 to 90 degrees.").nullable(), azimuth: z.number().min(0, "Direction is from 0 to 360 degrees.").max(360, "Direction is from 0 to 360 degrees.").nullable(),
  installed: Day.nullable(), equipment: Text(200), rate: z.number().int().min(10, "Give the value of a kWh, such as 0.16.").max(2000, "That is over $2 for a kWh.").nullable(), note: Text(2000),
};
const d = siteFields;
export const SiteShape = z.object({ ...d, place: d.place.default(""), zip: d.zip.default(""), lat: d.lat.default(null), lon: d.lon.default(null), tilt: d.tilt.default(null), azimuth: d.azimuth.default(null), installed: d.installed.default(null), equipment: d.equipment.default(""), rate: d.rate.default(null), note: d.note.default("") });
// Not from SiteShape: a missing field there would come back as its default and wipe what is saved.
export const SiteChange = z.object(siteFields).partial();
export type SiteRow = { id: string; name: string; place: string; zip: string; lat: number; lon: number; elevation: number; kw: number; tilt: number | null; azimuth: number | null; installed: string | null; equipment: string; rate: number | null; note: string; created_at: string; updated_at: string };
export const sites = (ws: Pick<Where, "data">) => ws.data.list<SiteRow>("site", { order: "name", limit: 5000 });
type Spot = { zip?: string; lat?: number | null; lon?: number | null };
/** Puts a system on the map: by its own figures, by the table of ZIP codes if this server has one, or where another system with the same ZIP code is. */
const sameZip = (others: Spot[], zip: string) => others.find((o) => o.zip && zip5(o.zip) === zip5(zip) && typeof o.lat === "number" && typeof o.lon === "number");
function placed<T extends Spot>(v: T, others: Spot[]): T & { lat: number; lon: number } {
  if (typeof v.lat === "number" && typeof v.lon === "number") {
    // Guam is the one place with ZIP codes east of Greenwich.
    if (v.zip && !v.zip.startsWith("969") && v.lon > 0) throw new Oops(400, `In the United States longitude starts with a minus: ${-v.lon}, not ${v.lon}.`);
    return v as T & { lat: number; lon: number };
  }
  const same = v.zip ? sameZip(others, v.zip) : undefined, p = v.zip ? zipPlace(v.zip) ?? (same ? { lat: same.lat!, lon: same.lon! } : null) : null;
  if (!p) throw new Oops(400, v.zip ? `We don't know where ZIP code ${v.zip} is. Give the latitude and longitude too.` : "Give the latitude and longitude, or a ZIP code we know.");
  return { ...v, ...p };
}
export function addSites(ws: Where, list: z.infer<typeof SiteShape>[]): SiteRow[] {
  const old = sites(ws), have = new Set(old.map((s) => plainName(s.name)));
  for (const s of list) { const k = plainName(s.name); if (have.has(k)) throw new Oops(409, `There is already a system named ${s.name}. Give each one its own name.`); have.add(k); }
  assertRoom(ws.id, "systems", { adding: list.length });
  return db().transaction(() => list.map((s) => ws.data.insert<SiteRow>("site", placed(s, [...old, ...list]))))();
}
export function changeSite(ws: Where, id: string, v: z.infer<typeof SiteChange>): SiteRow {
  const old = ws.data.get<SiteRow>("site", id, "That system");
  if (v.name !== undefined && sites(ws).some((s) => s.id !== id && plainName(s.name) === plainName(v.name!))) throw new Oops(409, `There is already a system named ${v.name}.`);
  // A new ZIP moves it, unless exact figures came with it. Where nobody knows the new ZIP, the figures on the form stay.
  const others = sites(ws).filter((s) => s.id !== id), known = v.zip ? zipPlace(v.zip) !== null || sameZip(others, v.zip) !== undefined : false;
  const moved = v.zip !== undefined && v.zip !== old.zip && v.zip !== "" && (v.lat === undefined || v.lat === null || (known && v.lat === old.lat && v.lon === old.lon));
  const change: Record<string, unknown> = { ...v }; if (moved) Object.assign(change, placed({ zip: v.zip, lat: null, lon: null }, others)); else { if (v.lat === null) delete change.lat; if (v.lon === null) delete change.lon; }
  return ws.data.update<SiteRow>("site", id, change, "That system");
}
export function dropSite(ws: Who, id: string): SiteRow {
  const s = ws.data.get<SiteRow>("site", id, "That system"); assertFree(siteRemoval(ws, s));
  const q = { where: { site_id: id }, limit: 10000 }, held = [...ws.data.list<JobRow>("job", q), ...ws.data.list<ClaimRow>("claim", q).flatMap((c) => [c, ...ws.data.list<Version>("claim_version", { where: { claim_id: c.id } })])].flatMap((x) => JSON.parse(x.photos) as string[]);
  ws.data.remove("site", id); dropPhotos(ws, held); return s;
}

// Production exports
const HOLDS = ["day", "name", "part", "energy", "total", "power", "peak", "skip"] as const, SCALES = ["Wh", "kWh", "MWh", "W", "kW"] as const;
export const UploadShape = z.object({
  sheet: Text(300).default(""),
  layout: z.object({ head: z.number().int().min(-1).max(200), order: z.enum(["mdy", "dmy"]), columns: z.array(z.object({ holds: z.enum(HOLDS), scale: z.enum(SCALES), label: z.string().max(300) })).min(1).max(1200) }),
  /** Which system each thing in the file is. */
  map: z.array(z.object({ label: z.string().max(200), part: z.string().max(120), site: z.string().min(1).max(64), as: Text(80).default("") })).min(1, "Say which system this is.").max(5000),
});
export type Counts = { systems: number; days: number; blank: number; left: number; labels: string[] };
export type UploadRow = { id: string; file_id: string | null; file_name: string; file_hash: string; from_day: string; to_day: string; counts: string; added_by: string; created_at: string };
export const uploads = (ws: Pick<Where, "data">) => ws.data.list<UploadRow>("upload", { desc: true, limit: 2000 });
export type HeadingRow = { id: string; plain: string; site_id: string; part: string };
export const headingKey = (label: string, part: string) => `${plainName(label)}|${plainName(part)}`;
export const headings = (ws: Pick<Where, "data">) => ws.data.list<HeadingRow>("heading", { limit: 20000 });

type Days = Map<number, { kwh: number | null; peak: number | null }>;
/** Stores days month by month. */
export function putDays(ws: Pick<Where, "data">, upload_id: string, site_id: string, part: string, days: Days) {
  const months = new Map<string, { kwh: (number | null)[]; peak: (number | null)[]; last: string }>();
  for (const [n, v] of [...days].sort((a, b) => a[0] - b[0])) {
    const day = iso(n), m = day.slice(0, 7); let row = months.get(m);
    if (!row) { const size = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate(); months.set(m, (row = { kwh: Array(size).fill(null), peak: Array(size).fill(null), last: day })); }
    row.kwh[+day.slice(8) - 1] = v.kwh; row.peak[+day.slice(8) - 1] = v.peak; row.last = day;
  }
  for (const [month, r] of months) ws.data.insert("output", { upload_id, site_id, part, month, last: r.last, kwh: r.kwh, peak: r.peak.some((x) => x !== null) ? r.peak : null });
}

export async function addUpload(ws: Where, given: { name: string; bytes: Uint8Array }, v: z.infer<typeof UploadShape>): Promise<UploadRow> {
  const hash = createHash("sha256").update(given.bytes).digest("hex"), mark = v.sheet ? `${hash}:${v.sheet}` : hash;
  if (uploads(ws).some((u) => u.file_hash === mark)) throw new Oops(409, "This very file is already here. Delete the earlier one first if you want to read it another way.");
  let sheet; try { const all = openFile(given.bytes, given.name); sheet = v.sheet ? all.find((s) => s.name === v.sheet) : all[0]; } catch (e) { if (e instanceof CannotRead) throw new Oops(400, e.message); throw e; }
  if (!sheet) throw new Oops(400, "We can't find that part of the file.");
  if (!v.layout.columns.some((c) => c.holds === "day") || !v.layout.columns.some((c) => ["energy", "total", "power"].includes(c.holds))) throw new Oops(400, "Choose a column for the date and one for the energy or power.");
  const got = take(sheet.rows, v.layout as Layout, given.name.replace(/\.\w+$/, "")), own = new Map(sites(ws).map((s) => [s.id, s]));
  const chosen = v.map.map((m) => { const site = own.get(m.site); if (!site) throw new Oops(400, "One of the systems you chose is not in your list. Reload the page."); const t = got.taken.find((x) => x.label === m.label && x.part === m.part); if (!t) throw new Oops(400, `We can't find "${m.label || m.part}" in the file with these columns.`); return { m, t, site }; });
  const twice = new Set<string>(); for (const { m, site } of chosen) { const k = `${m.site}|${plainName(m.as)}`; if (twice.has(k)) throw new Oops(400, `Two columns are set to ${site.name}${m.as ? `, ${m.as}` : ""}. If they are its inverters or strings, give each a name.`); twice.add(k); }
  // Figures belong to the day at the roof, which can differ from the day at the office.
  if (chosen.some(({ t, site }) => { const end = lastDayAt(site.lon); return [...t.days.keys()].some((x) => x > end); })) throw new Oops(400, "Some dates are in the future. Check whether the month or the day comes first.");
  let figures = 0, blank = 0, from = Infinity, to = -Infinity; for (const { t } of chosen) for (const [x, y] of t.days) { if (y.kwh === null) blank++; else figures++; from = Math.min(from, x); to = Math.max(to, x); }
  if (!figures) throw new Oops(400, "There is no day with a figure in it. Check the columns.");
  const plain = !(given.bytes[0] === 0x50 && given.bytes[1] === 0x4b), file = await saveFile(ws.id, ws.userId, { name: given.name, bytes: plain ? new TextEncoder().encode(textOf(given.bytes)) : given.bytes });
  try {
    return db().transaction(() => {
      const counts: Counts = { systems: new Set(chosen.map((c) => c.m.site)).size, days: figures, blank, left: got.wrong.length, labels: chosen.map((c) => c.m.label).slice(0, 5) };
      const u = ws.data.insert<UploadRow>("upload", { file_id: file.id, file_name: file.name, file_hash: mark, from_day: iso(from), to_day: iso(to), counts, added_by: ws.userName });
      const known = new Map(headings(ws).map((h) => [h.plain, h]));
      for (const { m, t } of chosen) {
        putDays(ws, u.id, m.site, m.as, t.days);
        const key = headingKey(m.label, m.part), h = known.get(key); if (h) ws.data.update("heading", h.id, { site_id: m.site, part: m.as }); else ws.data.insert("heading", { plain: key, site_id: m.site, part: m.as });
      }
      return u;
    })();
  } catch (e) { deleteFile(ws.id, file.id); throw e; }
}
export function dropUpload(ws: Who, id: string) { assertFree(uploadRemoval(ws, ws.data.get<UploadRow>("upload", id, "That upload"))); const u = ws.data.remove<UploadRow>("upload", id, "That upload"); if (u.file_id) try { deleteFile(ws.id, u.file_id); } catch { /* It is gone already. */ } return u; }

// Visits and other decisions
export const STATES = ["waiting", "visit", "explained", "done"] as const;
export type JobRow = { id: string; site_id: string; state: (typeof STATES)[number]; since: string; seen: string; why: string; visit_on: string | null; visitor: string; found: string; cause: string; fixed_on: string | null; photos: string; closed_by: string; finished_at: string | null; created_at: string; updated_at: string };
const jobFields = { state: z.enum(STATES), why: Text(1000), visit_on: Day.nullable(), visitor: Text(80), found: Text(4000), cause: z.enum(["", ...CAUSES]), fixed_on: Day.nullable(), photos: z.array(z.string().max(64)).max(12, "Up to 12 photos.") };
export const JobShape = z.object({ site: z.string().min(1), state: jobFields.state, why: jobFields.why.default(""), visit_on: jobFields.visit_on.default(null), visitor: jobFields.visitor.default("") });
export const JobChange = z.object(jobFields).partial();
export const jobs = (ws: Pick<Where, "data">) => ws.data.list<JobRow>("job", { desc: true, limit: 10000 });
function checkJob(ws: Where, j: { state: string; why: string; visit_on: string | null; cause: string; found: string; fixed_on: string | null }, was: string | null = null) {
  if (j.state === "visit" && !j.visit_on) throw new Oops(400, "Choose the day of the visit.");
  if (j.state === "explained" && !j.why) throw new Oops(400, "Write down why this is no fault, so the next person knows.");
  if (j.state === "done" && !j.cause) throw new Oops(400, "Choose what was found.");
  // A day that is saved already is not checked again: after a move to a zone further west it can still be to come.
  if (j.fixed_on && j.fixed_on !== was && j.fixed_on > today(ws)) throw new Oops(400, "The repair can't be in the future.");
}
export function addJob(ws: Where, v: z.infer<typeof JobShape>, seen: object, since: string): JobRow {
  ws.data.get("site", v.site, "That system");
  if (v.state === "done") throw new Oops(400, "Plan the visit first, then write down what was found.");
  if (jobs(ws).some((j) => j.site_id === v.site && (j.state === "visit" || j.state === "waiting"))) throw new Oops(409, "This system already has an open visit. Change that one.");
  const row = { site_id: v.site, state: v.state, why: v.why, visit_on: v.visit_on, visitor: v.visitor }; checkJob(ws, { ...row, cause: "", found: "", fixed_on: null });
  return ws.data.insert<JobRow>("job", { ...row, since, seen });
}
export function changeJob(ws: Who, id: string, v: z.infer<typeof JobChange>): JobRow {
  const old = ws.data.get<JobRow>("job", id, "That visit"); checkJob(ws, { ...old, ...v } as JobRow, old.fixed_on); assertPhotosStay(ws, old, v.photos);
  for (const p of v.photos ?? []) if (!/^image\//.test(getFile(ws.id, p).type)) throw new Oops(400, "Add photos only: JPEG, PNG or WebP.");
  ws.data.update<JobRow>("job", id, { ...v, ...(v.state === "done" && old.state !== "done" ? { closed_by: ws.userName } : {}) }, "That visit");
  return ws.data.get<JobRow>("job", id); // read again, with the mark that the database sets
}
export function dropJob(ws: Who, id: string): JobRow { const j = ws.data.get<JobRow>("job", id, "That visit"); assertFree(visitRemoval(ws, j)); ws.data.remove("job", id); dropPhotos(ws, JSON.parse(j.photos)); return j; }

// Draft warranty claims
export type ClaimRow = { id: string; site_id: string; job_id: string | null; addressed: string; facts: string; part: string; serial: string; cause: string; ask: string; state: "draft" | "final"; final_by: string; dated: string; photos: string; finished_at: string | null; created_at: string; updated_at: string };
export const ClaimShape = z.object({ site: z.string().min(1), job: z.string().nullable().default(null) });
export const ClaimChange = z.object({ addressed: Text(200), part: Text(200), serial: Text(120), cause: Text(4000), ask: Text(1000), state: z.enum(["draft", "final"]) }).partial();
export const claims = (ws: Pick<Where, "data">) => ws.data.list<ClaimRow>("claim", { desc: true, limit: 5000 });
export function addClaim(ws: Where, site: string, job: JobRow | null, facts: object): ClaimRow {
  // The guess never goes in. Only what a person found on the visit.
  return ws.data.insert<ClaimRow>("claim", { id: randomUUID(), site_id: site, job_id: job?.id ?? null, dated: today(ws), facts, cause: job?.state === "done" ? [job.cause, job.found].filter(Boolean).join(". ") : "" });
}
export function changeClaim(ws: Where, id: string, v: z.infer<typeof ClaimChange>): ClaimRow {
  const old = ws.data.get<ClaimRow>("claim", id, "That claim"), next = { ...old, ...v };
  if (old.state === "final" && v.state !== "draft") throw new Oops(409, "This claim is marked as final. Open it again to change it.");
  if (next.state === "final") for (const [k, what] of [["addressed", "who the claim goes to"], ["part", "the part you claim for"], ["cause", "what you found on site"], ["ask", "what you ask for"]] as const) if (!next[k]) throw new Oops(400, `Fill in ${what} first.`);
  const job = next.state === "final" && old.job_id ? ws.data.find<JobRow>("job", old.job_id) : undefined;
  return db().transaction(() => {
    if (old.state === "final") keepVersion(ws.data, old);
    ws.data.update("claim", id, { ...v, dated: today(ws), ...(next.state === "final" ? { final_by: ws.userName, photos: job?.photos ?? old.photos } : { final_by: "" }) });
    return ws.data.get<ClaimRow>("claim", id); // read again, with the mark that the database sets
  })();
}
export function dropClaim(ws: Who, id: string): ClaimRow {
  const c = ws.data.get<ClaimRow>("claim", id, "That claim"); assertFree(claimRemoval(ws, c));
  const held = [c, ...ws.data.list<Version>("claim_version", { where: { claim_id: id } })].flatMap((x) => JSON.parse(x.photos) as string[]);
  ws.data.remove("claim", id); dropPhotos(ws, held); return c;
}
