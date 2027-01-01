import { db } from "../server/db.ts";
import { Oops } from "../server/errors.ts";
import { deleteFile, fileInUse } from "../server/files.ts";
import type { Scoped } from "../server/scoped.ts";
import type { Workspace } from "../server/workspace.ts";
import type { ClaimRow, JobRow, SiteRow, UploadRow } from "./records.ts";
import { plural } from "./words.ts";

/** The database marks a claim the first time it is finished, and a visit the first time it is written up. The mark stays when someone opens the record again. */
type Who = Pick<Workspace, "id" | "role" | "data">;
/** What a button to delete needs: why this person can't, or the question to ask first. */
export type Removal = { blocked: string | null; ask: string };

/** Says who can do it. Everyone in a workspace sees these names on the Workspace page. */
function askOwner(ws: Pick<Who, "id">) {
  const names = (db().prepare("select u.name from member m join user u on u.id = m.userId where m.organizationId = ? and m.role = 'owner' order by m.createdAt").all(ws.id) as { name: string }[]).map((o) => o.name);
  return `Only an owner can delete it.${!names.length ? "" : ` Ask ${names.length > 3 ? `${names.slice(0, 3).join(", ")} or another owner` : names.join(" or ")}.`}`;
}
const unless = (ws: Who, kept: string | false) => (kept && ws.role !== "owner" ? `${kept} ${askOwner(ws)}` : null);
const and = (...parts: (string | number | false)[]) => { const l = parts.filter(Boolean); return l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l.at(-1)}` : `${l[0] ?? ""}`; };
const both = (claims: number, visits: number) => and(claims && plural(claims, "finished claim"), visits && plural(visits, "written-up visit"));

export function claimRemoval(ws: Who, c: ClaimRow): Removal {
  const old = versionsOf(ws.data, c.id).length, was = c.state === "final" ? `It was finished by ${c.final_by}.` : "It was finished before and opened again.";
  return { blocked: unless(ws, !!c.finished_at && "This claim was finished, so it is kept."), ask: `Delete this claim?${c.finished_at ? ` ${was}` : ""}${old ? ` ${plural(old, "earlier finished version")} of it will go too.` : ""} Nobody can bring it back.` };
}
export function visitRemoval(ws: Who, j: JobRow): Removal {
  const photos = (JSON.parse(j.photos) as string[]).length;
  return { blocked: unless(ws, !!j.finished_at && "This visit was written up, so it is kept."), ask: `Delete ${and("this visit", !!j.finished_at && "what was found", photos && plural(photos, "photo"))}? ${j.finished_at ? "It was written up. " : ""}A claim made from it stays. Nobody can bring the visit back.` };
}
export function siteRemoval(ws: Who, s: SiteRow): Removal {
  const q = { where: { site_id: s.id }, limit: 10000 }, c = ws.data.list<ClaimRow>("claim", q), j = ws.data.list<JobRow>("job", q), done = both(c.filter((x) => x.finished_at).length, j.filter((x) => x.finished_at).length);
  return { blocked: unless(ws, !!done && `This system has ${done}, so it is kept.`), ask: `Delete ${s.name} with ${and("its readings", j.length && plural(j.length, "visit or decision", "visits and decisions"), c.length && plural(c.length, "claim"))}?${done ? ` That includes ${done}.` : ""} Nobody can bring them back.` };
}
/** An upload is behind a finished record when it holds readings of that system and was here when the record was first finished. */
export function uploadRemoval(ws: Who, u: UploadRow): Removal {
  const behind = (table: "claim" | "job") => (db().prepare(`select count(*) n from ${table} r where r.workspace_id = @ws and r.finished_at >= @at and exists (select 1 from output o where o.workspace_id = @ws and o.upload_id = @id and o.site_id = r.site_id)`).get({ ws: ws.id, id: u.id, at: u.created_at }) as { n: number }).n;
  const done = both(behind("claim"), behind("job"));
  return { blocked: unless(ws, !!done && `Its readings are behind ${done}, so it is kept.`), ask: `Delete ${u.file_name} and the readings that came with it?${done ? ` They are behind ${done}. Those stay, but nobody can check them against the readings again.` : ""} Nobody can bring the readings back from here.` };
}
export function assertFree(r: Removal) { if (r.blocked) throw new Oops(403, r.blocked, "owner_only"); }
/** Photos of a visit that was written up once are part of it. */
export function assertPhotosStay(ws: Who, old: JobRow, next: string[] | undefined) {
  if (next && old.finished_at && ws.role !== "owner" && (JSON.parse(old.photos) as string[]).some((p) => !next.includes(p))) throw new Oops(403, `This visit was written up, so its photos are kept. ${askOwner(ws).replace("delete it", "take one out")}`, "owner_only");
}
/** Deletes photos that no record holds any more. */
export function dropPhotos(ws: Pick<Who, "id">, ids: string[]) {
  for (const id of new Set(ids)) if (!fileInUse(ws.id, id)) try { deleteFile(ws.id, id); } catch { /* It is gone already. */ }
}

export type Version = Pick<ClaimRow, "addressed" | "part" | "serial" | "cause" | "ask" | "dated" | "photos" | "final_by"> & { id: string; claim_id: string; finished_at: string; created_at: string };
export const versionsOf = (d: Scoped, claim_id: string) => d.list<Version>("claim_version", { where: { claim_id }, order: "finished_at", desc: true });
/** Keeps a finished claim as it stands, before it is opened again. A finished claim can't be changed, so its last change is when it was finished. */
export const keepVersion = (d: Scoped, c: ClaimRow) => d.insert<Version>("claim_version", { claim_id: c.id, addressed: c.addressed, part: c.part, serial: c.serial, cause: c.cause, ask: c.ask, dated: c.dated, photos: c.photos, final_by: c.final_by, finished_at: c.updated_at });
