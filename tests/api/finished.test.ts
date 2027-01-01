import Database from "better-sqlite3";
import { cpSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join as path } from "node:path";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import { db, migrate } from "@/server/db";
import { currentWorkspace } from "@/server/workspace";
import { join, type Person, signUp, upload } from "./helpers";
import { after, end, exportOf, same, sending, town } from "./made";

const who = vi.hoisted(() => ({ ws: null as unknown }));
vi.mock("@/server/page", () => ({ pageWorkspace: async () => who.ws }));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("not found"); }, usePathname: () => "/app", useRouter: () => ({}) }));
async function see(p: Person, page: Promise<{ default: unknown }>, id = "", query: Record<string, string> = {}) {
  who.ws = await currentWorkspace(new Headers({ cookie: [...p.cookies].map(([k, v]) => `${k}=${v}`).join("; ") }));
  return renderToStaticMarkup(await ((await page).default as (x: object) => Promise<ReactElement>)({ params: Promise.resolve({ id }), searchParams: Promise.resolve(query) })).replace(/<!-- -->/g, "");
}
const claimPage = () => import("@/app/app/claims/[id]/page"), visitPage = () => import("@/app/app/visits/[id]/page"), systemPage = () => import("@/app/app/systems/[id]/page"), uploadsPage = () => import("@/app/app/uploads/page");
const png = () => upload("roof.png", Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"), "image/png");

let owner: Person, member: Person, elm: string, fir: string, readings: string;
beforeEach(async () => { owner = await signUp(); member = await join(owner); const t = await town(owner, after(70, 0.5)); elm = t.elm; fir = t.list[1]!.id; readings = t.upload; });
const say = { addressed: "The maker", part: "Inverter", cause: "It did not start.", ask: "A new one." };
const draft = async (site = elm, job: string | null = null) => (await member.ok("POST", "/api/claims", { site, job })).claim.id as string;
const finish = async (id: string) => (await member.ok("PATCH", `/api/claims/${id}`, { ...say, state: "final" })).claim;
const visit = async (photos: string[] = []) => { const { visit: v } = await member.ok("POST", "/api/visits", { site: elm, state: "visit", visit_on: "2027-01-04" }); await member.ok("PATCH", `/api/visits/${v.id}`, { photos }); return v.id as string; };
const written = (id: string) => member.ok("PATCH", `/api/visits/${id}`, { state: "done", cause: "Shade", found: "A branch." });
const photo = async () => (await member.ok("POST", "/api/files", png())).file.id as string;
const count = (table: string) => (db().prepare(`select count(*) n from ${table} where workspace_id = ?`).get(owner.ws) as { n: number }).n;
async function kept(url: string, why: string) {
  const res = await member.call("DELETE", url); expect(res.status, url).toBe(403);
  const { error, code } = await res.json(); expect(code).toBe("owner_only"); expect(error).toContain(why); expect(error).toContain(`Ask ${owner.email.split("@")[0]}.`);
}

test("a member can delete what was never finished", async () => {
  const c = await draft(), v = await visit();
  for (const url of [`/api/claims/${c}`, `/api/visits/${v}`, `/api/uploads/${readings}`, `/api/systems/${elm}`]) await member.ok("DELETE", url);
  expect([count("claim"), count("job"), count("upload"), count("site")]).toEqual([0, 0, 0, 3]);
});

test("a claim that was finished once is kept for an owner, also when it is open again", async () => {
  const c = await draft(); expect((await finish(c)).finished_at).toMatch(/^\d{4}-/); const mark = (await member.ok("GET", `/api/claims/${c}`)).claim.finished_at;
  await kept(`/api/claims/${c}`, "This claim was finished, so it is kept.");
  const again = (await member.ok("PATCH", `/api/claims/${c}`, { state: "draft" })).claim; expect(again).toMatchObject({ state: "draft", finished_at: mark });
  await kept(`/api/claims/${c}`, "This claim was finished"); await kept(`/api/systems/${elm}`, "This system has 1 finished claim"); await kept(`/api/uploads/${readings}`, "Its readings are behind 1 finished claim");
  // A system that only lent its weather is not held.
  await member.ok("DELETE", `/api/systems/${fir}`);
  await owner.ok("DELETE", `/api/claims/${c}`); expect([count("claim"), count("claim_version")]).toEqual([0, 0]);
  await member.ok("DELETE", `/api/uploads/${readings}`); await member.ok("DELETE", `/api/systems/${elm}`);
});

test("a visit that was written up once is kept too, whatever it is set to later", async () => {
  const one = await photo(), v = await visit([one]); await written(v);
  for (const state of ["done", "explained"]) {
    await member.ok("PATCH", `/api/visits/${v}`, { state, why: "Seen." });
    await kept(`/api/visits/${v}`, "This visit was written up, so it is kept."); await kept(`/api/systems/${elm}`, "1 written-up visit"); await kept(`/api/uploads/${readings}`, "1 written-up visit");
  }
  // Its photos are part of it. A member may add one, and only an owner may take one out.
  const two = await photo(); await member.ok("PATCH", `/api/visits/${v}`, { photos: [one, two] });
  expect((await member.call("PATCH", `/api/visits/${v}`, { photos: [two] })).status).toBe(403); expect((await member.call("DELETE", `/api/files/${one}`)).status).toBe(409);
  await owner.ok("DELETE", `/api/visits/${v}`); expect([count("job"), count("file")]).toEqual([0, 1]); // the export is still there, the photos went with the visit
});

test("an upload that came after the work was finished is not behind it", async () => {
  await finish(await draft()); const list = (await member.ok("GET", "/api/systems")).systems;
  const { upload: later } = await member.ok("POST", "/api/uploads", sending(exportOf({ Elm: same, Fir: same }, 20, end), list, "later.csv"));
  await member.ok("DELETE", `/api/uploads/${later.id}`); await kept(`/api/uploads/${readings}`, "1 finished claim");
  await owner.ok("DELETE", `/api/uploads/${readings}`); expect(count("claim")).toBe(1);
});

test("the version that was finished stays as it was when the claim is opened and changed", async () => {
  const one = await photo(), v = await visit([one]); await written(v); const c = await draft(elm, v); await finish(c);
  const get = () => member.ok("GET", `/api/claims/${c}`), paper = async (p: Person, query = {}) => /<article.*<\/article>/s.exec(await see(p, claimPage(), c, query))![0];
  const first = await paper(member); expect((await get()).versions).toEqual([]); expect(first).toContain(`/api/files/${one}`);
  // A finished claim can't be changed without opening it, and a photo added to the visit later is not in it.
  expect((await member.call("PATCH", `/api/claims/${c}`, { part: "Fuse" })).status).toBe(409);
  await member.ok("PATCH", `/api/visits/${v}`, { photos: [one, await photo()] }); expect(await paper(member)).toBe(first);
  await member.ok("PATCH", `/api/claims/${c}`, { state: "draft", part: "Fuse", ask: "Money back." });
  const { versions: [old], claim } = await get(); expect(old).toMatchObject({ ...say, photos: [one], final_by: member.email.split("@")[0] }); expect(claim).toMatchObject({ part: "Fuse", state: "draft" });
  expect(await paper(member, { version: old.id })).toBe(first); expect(await see(member, claimPage(), c)).toContain("Finished before");
  await finish(c); await member.ok("PATCH", `/api/claims/${c}`, { state: "draft" }); expect((await get()).versions).toHaveLength(2);
  // The photo is held by the claim also when the visit is gone.
  await owner.ok("DELETE", `/api/visits/${v}`); expect(await paper(member, { version: old.id })).toBe(first); expect((await member.get(`/api/files/${one}`)).status).toBe(200);
  await expect(see(member, claimPage(), c, { version: "nope" })).rejects.toThrow("not found");
  // Another firm can't see it.
  const other = await signUp(); await expect(see(other, claimPage(), c, { version: old.id })).rejects.toThrow("not found");
  await owner.ok("DELETE", `/api/systems/${elm}`); expect([count("claim"), count("claim_version"), count("file")]).toEqual([0, 0, 1]);
});

test("a member reads whom to ask, and an owner is told what goes", async () => {
  const v = await visit([await photo()]), c = await draft(elm, v);
  for (const [page, id, word] of [[claimPage, c, "Delete claim"], [visitPage, v, "Delete visit"], [systemPage, elm, "Delete system"], [uploadsPage, "", "Delete"]] as const) expect(await see(member, page(), id)).toContain(`>${word}</button>`);
  await written(v); await finish(c); const ask = `Only an owner can delete it. Ask ${owner.email.split("@")[0]}.`;
  for (const [page, id, word] of [[claimPage, c, "Delete claim"], [visitPage, v, "Delete visit"], [systemPage, elm, "Delete system"], [uploadsPage, "", "Delete"]] as const) {
    const m = await see(member, page(), id), o = await see(owner, page(), id); expect(m).toContain(ask); expect(m).not.toContain(`>${word}</button>`); expect(o).not.toContain(ask); expect(o).toContain(`>${word}</button>`);
  }
  const { siteRemoval, uploadRemoval, visitRemoval } = await import("@/product/finished"), ws = (await currentWorkspace(new Headers({ cookie: [...owner.cookies].map(([k, x]) => `${k}=${x}`).join("; ") })))!;
  expect(siteRemoval(ws, ws.data.get("site", elm)).ask).toBe("Delete Elm with its readings, 1 visit or decision and 1 claim? That includes 1 finished claim and 1 written-up visit. Nobody can bring them back.");
  expect(uploadRemoval(ws, ws.data.get("upload", readings)).ask).toContain("They are behind 1 finished claim and 1 written-up visit."); expect(visitRemoval(ws, ws.data.get("job", v)).ask).toBe("Delete this visit, what was found and 1 photo? It was written up. A claim made from it stays. Nobody can bring the visit back.");
});

test("finished work from before gets its mark, and every old row stays as it was", () => {
  const dir = mkdtempSync(path(tmpdir(), "before-")), d = new Database(":memory:"); for (const f of readdirSync("migrations").filter((x) => x !== "0102_finished.sql")) cpSync(path("migrations", f), path(dir, f));
  migrate(d, dir); const at = "2026-12-01T10:00:00.000Z";
  d.exec(`insert into organization (id, name, slug, createdAt) values ('w', 'W', 'w', '${at}'); insert into site (id, workspace_id, name, lat, lon, kw) values ('s', 'w', 'Elm', 38, -100, 6);
    insert into job (id, workspace_id, site_id, state, since, photos, updated_at) values ('j1', 'w', 's', 'done', '', '["p"]', '${at}'), ('j2', 'w', 's', 'visit', '', '[]', '${at}');
    insert into claim (id, workspace_id, site_id, job_id, facts, state, updated_at) values ('c1', 'w', 's', 'j1', '{}', 'final', '${at}'), ('c2', 'w', 's', 'j1', '{}', 'draft', '${at}')`);
  const all = () => ["job", "claim"].flatMap((t) => d.prepare(`select * from ${t} order by id`).all() as Record<string, unknown>[]), before = all();
  expect(migrate(d)).toEqual(["0102_finished.sql"]); const now = all(); before.forEach((b, i) => expect(now[i]).toMatchObject(b));
  expect(now.map((x) => x.finished_at)).toEqual([at, null, at, null]); expect(now.slice(2).map((x) => x.photos)).toEqual(['["p"]', "[]"]);
  d.close(); rmSync(dir, { recursive: true });
});
