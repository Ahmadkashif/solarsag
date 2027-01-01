import { cpSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join as path } from "node:path";
import Database from "better-sqlite3";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { unzipSync } from "fflate";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { iso, num } from "@/engine/days";
import { lastDayAt } from "@/product/clock";
import { db, migrate } from "@/server/db";
import { currentWorkspace } from "@/server/workspace";
import { Browser, type Person, signUp } from "./helpers";
import { add, exportOf, same, sending } from "./made";

// It is 01:00 UTC on March 10. In New York and Los Angeles it is still the evening of March 9.
const HERE = "2027-03-09", UTC = "2027-03-10", clock = (at: string) => vi.setSystemTime(new Date(at));
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); clock("2027-03-10T01:00:00Z"); });
afterEach(() => { vi.useRealTimers(); });
const who = vi.hoisted(() => ({ ws: null as unknown }));
vi.mock("@/server/page", () => ({ pageWorkspace: async () => who.ws }));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("not found"); }, usePathname: () => "/app", useRouter: () => ({}) }));
/** A page as this person sees it, with its clock. */
async function see(p: Person, page: Promise<{ default: unknown }>, id = "") {
  who.ws = await currentWorkspace(new Headers({ cookie: [...p.cookies].map(([k, v]) => `${k}=${v}`).join("; ") }));
  return renderToStaticMarkup(await ((await page).default as (x: object) => Promise<ReactElement>)({ params: Promise.resolve({ id }), searchParams: Promise.resolve({}) })).replace(/<!-- -->/g, "");
}
const fleetPage = () => import("@/app/app/page"), visits = () => import("@/app/app/visits/page"), visit = () => import("@/app/app/visits/[id]/page"), system = () => import("@/app/app/systems/[id]/page"), claim = () => import("@/app/app/claims/[id]/page"), history = () => import("@/app/app/history/page");
const houses = { Elm: same, Fir: same, Ash: same, Oak: same };
async function firm(p: Person) { const list = await add(p, "Elm", "Fir", "Ash", "Oak"); await p.ok("POST", "/api/uploads", sending(exportOf(houses, 60, num(HERE) - 1), list)); return list; }

test("a visit planned for today is not late until the day ends where the firm works", async () => {
  const p = await signUp(), [elm] = await firm(p), { visit: v } = await p.ok("POST", "/api/visits", { site: elm!.id, state: "visit", visit_on: HERE });
  const late = async () => [(await see(p, fleetPage())).includes("Visit was on"), (await see(p, system(), elm!.id)).includes("Visit was on"), (await see(p, visits())).includes("not written up yet")];
  expect(await late()).toEqual([false, false, false]);
  clock("2027-03-10T04:59:00Z"); expect(await late()).toEqual([false, false, false]);
  clock("2027-03-10T05:01:00Z"); expect(await late()).toEqual([true, true, true]);
  // It is still March 9 in Los Angeles.
  await p.ok("PUT", "/api/workspace/zone", { zone: "America/Los_Angeles" }); expect(await late()).toEqual([false, false, false]);
  expect(await see(p, visit(), v.id)).toContain(`max="${HERE}"`);
});

test("default dates and day limits follow the firm's day", async () => {
  const p = await signUp(), list = await firm(p), [elm, fir] = list;
  expect(await see(p, system(), fir!.id)).toContain(`value="${UTC}"`); // tomorrow, for a new visit
  const { visit: v } = await p.ok("POST", "/api/visits", { site: elm!.id, state: "visit", visit_on: HERE }), sheet = await see(p, visit(), v.id);
  expect(sheet).toContain(`max="${HERE}"`); expect(sheet).not.toContain(`max="${UTC}"`);
  const fixed = (day: string) => p.call("PATCH", `/api/visits/${v.id}`, { state: "done", cause: "Shade", found: "A branch.", fixed_on: day });
  expect((await fixed(UTC)).status).toBe(400); expect((await fixed(HERE)).status).toBe(200);
  // A system with no figures yet: the plan keeps today's date.
  const [bay] = await add(p, "Bay"), { visit: b } = await p.ok("POST", "/api/visits", { site: bay!.id, state: "waiting", why: "New." }); expect(b.seen.day).toBe(HERE);
});

test("figures go by the day at the roof, whatever the office's zone says", async () => {
  // The latest day a roof can have: in Kansas and New York it is March 9, in Tokyo March 10, whether or not the firm is there.
  expect([-100.9, -74, 139.7].map((lon) => iso(lastDayAt(lon, Date.parse("2027-03-10T01:00:00Z"))))).toEqual([HERE, HERE, UTC]);
  for (const zone of ["America/Los_Angeles", "Asia/Tokyo"]) {
    const p = await signUp(), list = await firm(p); await p.ok("PUT", "/api/workspace/zone", { zone });
    const up = (last: number, name: string) => p.post("/api/uploads", sending(exportOf(houses, 30, last), list, name));
    expect((await up(num(UTC), "tomorrow.csv")).status, zone).toBe(400); expect((await up(num(HERE), "today.csv")).status, zone).toBe(200);
  }
});

test("where it is already tomorrow, today is tomorrow's date", async () => {
  clock("2027-03-09T20:00:00Z"); const p = await signUp(), [elm] = await firm(p); await p.ok("PUT", "/api/workspace/zone", { zone: "Asia/Tokyo" });
  const { visit: v } = await p.ok("POST", "/api/visits", { site: elm!.id, state: "visit", visit_on: HERE }); expect(await see(p, visits())).toContain("not written up yet");
  const fixed = (day: string) => p.call("PATCH", `/api/visits/${v.id}`, { state: "done", cause: "Shade", found: "A branch.", fixed_on: day });
  expect((await fixed("2027-03-11")).status).toBe(400); expect((await fixed(UTC)).status).toBe(200);
});

test("saved moments show as the day and time they had there", async () => {
  const p = await signUp(), [elm] = await firm(p), { claim: c } = await p.ok("POST", "/api/claims", { site: elm!.id });
  // The database writes these moments by its own clock, so they are set here.
  const saved = "2027-03-10T01:00:00.000Z"; db().prepare("update audit set at = ? where workspace_id = ?").run(saved, p.ws);
  const paper = await see(p, claim(), c.id); expect(paper).toContain("Mar 9, 2027. Draft"); expect(paper).not.toContain("Mar 10, 2027. Draft");
  // A new zone moves no saved day.
  await p.ok("PUT", "/api/workspace/zone", { zone: "Asia/Tokyo" }); expect(await see(p, claim(), c.id)).toBe(paper); await p.ok("PUT", "/api/workspace/zone", { zone: "America/New_York" });
  db().prepare("update audit set at = ? where workspace_id = ?").run(saved, p.ws);
  const log = await see(p, history()); expect(log).toContain("Mar 9, 2027"); expect(log).not.toContain("Mar 10, 2027"); expect(log).toContain("20:00"); expect(log).toContain("America/New York time");
  const res = await p.get("/api/workspace/export"); expect(res.headers.get("content-disposition")).toContain(HERE); expect(Object.keys(unzipSync(new Uint8Array(await res.arrayBuffer())))).toContain("claim.csv");
});

test("the sample ends on the visitor's own yesterday", async () => {
  const b = new Browser(); await b.ok("POST", "/api/sample"); expect((await b.ok("GET", "/api/fleet")).to).toBe("2027-03-08");
});

test("a database from before opens with every row as it was, and old claims keep the date they showed", () => {
  const old = mkdtempSync(path(tmpdir(), "before-")), d = new Database(":memory:"), late = ["0004_zone.sql", "0101_claim_day.sql", "0102_finished.sql"];
  for (const f of readdirSync("migrations").filter((x) => !late.includes(x))) cpSync(path("migrations", f), path(old, f));
  migrate(d, old);
  d.exec("insert into organization (id, name, slug, createdAt) values ('w', 'W', 'w', '2027-01-01'); insert into workspace (id, trial_ends_at) values ('w', '2027-02-01'); insert into site (id, workspace_id, name, lat, lon, kw) values ('s', 'w', 'Elm', 38, -100, 6); insert into claim (id, workspace_id, site_id, facts, updated_at) values ('c', 'w', 's', '{}', '2027-01-15T01:00:00.000Z')");
  const all = () => ["workspace", "site", "claim"].map((t) => d.prepare(`select * from ${t}`).get() as object), before = all();
  expect(migrate(d)).toEqual(late); const now = all(); before.forEach((b, i) => expect(now[i]).toMatchObject(b));
  expect(now[0]).toMatchObject({ zone: null }); expect(now[2]).toMatchObject({ dated: "2027-01-15" }); d.close(); rmSync(old, { recursive: true });
});
