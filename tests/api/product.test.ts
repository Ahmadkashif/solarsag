import { rmSync } from "node:fs";
import { join } from "node:path";
import { strToU8, zipSync } from "fflate";
import { expect, test } from "vitest";
import { iso } from "@/engine/days";
import { keepZips, zipsKnown } from "@/product/zips";
import { env } from "@/server/env";
import { signUp, upload } from "./helpers";
import { add, after, end, exportOf, same, sending, stand, town } from "./made";

const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0, 0x1f, 0x15, 0xc4, 0x89]);

test("a roof that lost part of its array is found, dated and priced as a range, and its neighbors are not", async () => {
  const p = await signUp(), { elm, list } = await town(p, after(60, 0.6)); await p.ok("PUT", "/api/firm", { name: "Test Solar", rate: 200 });
  const s = await stand(p, elm);
  expect(s).toMatchObject({ group: "decide", state: "low", comparedWith: "many", guess: "part" });
  expect(Math.abs(Date.parse(s.since) / 864e5 - (end - 59))).toBeLessThan(6);
  expect(s.level).toBeGreaterThan(0.55); expect(s.level).toBeLessThan(0.65);
  // 40% of about 60 days of output lies inside the range.
  expect(s.lostKwh.low).toBeGreaterThan(0); expect(s.lostKwh.high).toBeGreaterThan(s.lostKwh.low * 1.1);
  for (const x of list.slice(1)) expect((await stand(p, x.id)).group).toBe("fine");
});

test("zeros and empty cells are both 'no production or no data', and only zeros are counted as lost", async () => {
  const a = await signUp(), z = await stand(a, (await town(a, after(8, 0))).elm), b = await signUp(), e = await stand(b, (await town(b, after(8, null))).elm);
  expect(z).toMatchObject({ state: "silent", guess: "no output" }); expect(z.lostKwh.high).toBeGreaterThan(0);
  expect(e).toMatchObject({ state: "silent", guess: "no output" }); expect(e.lostKwh).toBeNull();
});

test("a whole area that goes quiet is not four faults, and nobody is called fine", async () => {
  const p = await signUp(), list = await add(p, "Elm", "Fir", "Ash", "Oak"), off = after(6, 0);
  await p.ok("POST", "/api/uploads", sending(exportOf({ Elm: off, Fir: off, Ash: off, Oak: off }), list));
  for (const s of list) expect((await stand(p, s.id)).group).toBe("area");
});

test("added panels are a new start, and a later drop is measured from the new level", async () => {
  const grew = (y: number, back: number) => (back < 400 ? y * 1.5 : y);
  const a = await signUp(), x = await stand(a, (await town(a, grew, 1400)).elm); expect(x.group).toBe("fine"); expect(x.level).toBeGreaterThan(0.93); expect(x.level).toBeLessThan(1.07);
  const b = await signUp(), y = await stand(b, (await town(b, (v, back) => grew(v, back) * (back < 45 ? 2 / 3 : 1), 1400)).elm); expect(y.group).toBe("decide"); expect(y.level).toBeGreaterThan(0.6); expect(y.level).toBeLessThan(0.74);
});

test("the product says when a system has no neighbors", async () => {
  const p = await signUp(), list = await add(p, "Elm"); await p.ok("POST", "/api/uploads", sending(exportOf({ Elm: after(70, 0.5) }), list));
  const s = await stand(p, list[0]!.id); expect(s).toMatchObject({ comparedWith: "alone", neighbors: 0, state: "low" });
});

test("a new system is still learning, but a full stop is seen", async () => {
  const p = await signUp(), list = await add(p, "Elm", "Fir", "Ash", "Oak"), young = (y: number, back: number) => (back > 120 ? null : y);
  await p.ok("POST", "/api/uploads", sending(exportOf({ Elm: young, Fir: same, Ash: same, Oak: same }), list));
  expect((await stand(p, list[0]!.id)).group).toBe("learning");
  await p.ok("POST", "/api/uploads", sending(exportOf({ Elm: after(6, 0), Fir: same, Ash: same, Oak: same }, 30), list, "later.csv"));
  expect((await stand(p, list[0]!.id)).state).toBe("silent");
});

test("one inverter that stops is named, and its share is not blamed on the others", async () => {
  const p = await signUp(), list = await add(p, "Elm", "Fir", "Ash", "Oak"), half = (y: number) => y / 2;
  await p.ok("POST", "/api/uploads", sending(exportOf({ "Elm Inverter 1": half, "Elm Inverter 2": (y, b) => (b < 40 ? 0 : y / 2), Fir: same, Ash: same, Oak: same }), list));
  const s = await stand(p, list[0]!.id); expect(s.guess).toBe("inverter"); expect(s.parts).toMatchObject([{ name: "Inverter 2", share: 0 }]);
});

test("a plan, a visit, what was found and whether the repair worked", async () => {
  const p = await signUp(), { elm } = await town(p, (y, back) => (back < 70 && back >= 20 ? y * 0.5 : y));
  // At the time of the repair the roof was low. The figures since then are normal again.
  const { visit } = await p.ok("POST", "/api/visits", { site: elm, state: "visit", visit_on: iso(end - 20), visitor: "Mo" });
  expect((await p.post("/api/visits", { site: elm, state: "waiting" })).status).toBe(409);
  expect((await stand(p, elm)).group).toBe("planned");
  expect((await p.call("PATCH", `/api/visits/${visit.id}`, { state: "done" })).status).toBe(400);
  await p.ok("PATCH", `/api/visits/${visit.id}`, { state: "done", cause: "Breaker, fuse or disconnect", found: "Fuse blown, replaced.", fixed_on: iso(end - 20) });
  const s = await stand(p, elm); expect(["fine", "checking"]).toContain(s.group); expect(s.repair).toMatchObject({ worked: true });
});

test("a repair that did not work comes back to the list", async () => {
  const p = await signUp(), { elm } = await town(p, after(80, 0.5)), { visit } = await p.ok("POST", "/api/visits", { site: elm, state: "visit", visit_on: iso(end - 30) });
  await p.ok("PATCH", `/api/visits/${visit.id}`, { state: "done", cause: "Wiring or connector", found: "Remade a connector.", fixed_on: iso(end - 30) });
  expect((await stand(p, elm)).group).toBe("decide");
});

test("an explained drop stays quiet until output falls clearly further", async () => {
  const p = await signUp(), { elm, list } = await town(p, after(80, 0.7));
  expect((await p.post("/api/visits", { site: elm, state: "explained" })).status).toBe(400);
  await p.ok("POST", "/api/visits", { site: elm, state: "explained", why: "New dormer." }); expect((await stand(p, elm)).group).toBe("explained");
  await p.ok("POST", "/api/uploads", sending(exportOf({ Elm: (y) => y * 0.35, Fir: same, Ash: same, Oak: same }, 40), list, "later.csv")); expect((await stand(p, elm)).group).toBe("decide");
});

test("a claim holds what was measured and never our guess", async () => {
  const p = await signUp(), { elm } = await town(p, after(60, 0.5)), { claim } = await p.ok("POST", "/api/claims", { site: elm });
  expect(claim.cause).toBe(""); expect(JSON.stringify(claim)).not.toMatch(/likely|reason|part of the array|guess/i);
  expect(claim.facts.lost.high).toBeGreaterThan(claim.facts.lost.low); expect(claim.facts.months.length).toBeGreaterThan(12);
  const path = `/api/claims/${claim.id}`; expect((await p.call("PATCH", path, { state: "final" })).status).toBe(400);
  await p.ok("PATCH", path, { addressed: "Maker", part: "Inverter", cause: "Fan seized.", ask: "A new one.", state: "final" });
  expect((await p.call("PATCH", path, { part: "Other" })).status).toBe(409);
  await p.ok("PATCH", path, { state: "draft" }); await p.ok("PATCH", path, { part: "Other" });
});

test("uploads: overlap, the same file twice, a future date, and taking one back", async () => {
  const p = await signUp(), { elm, list } = await town(p, same), again = exportOf({ Elm: after(60, 0), Fir: same, Ash: same, Oak: same }, 50);
  const { upload: u } = await p.ok("POST", "/api/uploads", sending(again, list, "later.csv")); expect((await stand(p, elm)).state).toBe("silent");
  expect((await p.post("/api/uploads", sending(again, list, "renamed.csv"))).status).toBe(409);
  await p.ok("DELETE", `/api/uploads/${u.id}`); expect((await stand(p, elm)).group).toBe("fine");
  expect((await p.post("/api/uploads", sending(exportOf({ Elm: same }, 30, end + 20), list, "future.csv"))).status).toBe(400);
  // An empty row in a later file does not hide a figure.
  await p.ok("POST", "/api/uploads", sending(exportOf({ Elm: (y, b) => (b < 9 && b > 0 ? null : y), Fir: same, Ash: same, Oak: same }, 20), list, "gaps.csv")); expect((await stand(p, elm)).group).toBe("fine");
});

test("systems: names, and a place without any table of ZIP codes", async () => {
  const p = await signUp(), [s] = await add(p, "Elm"), one = (x: object) => p.post("/api/systems", { systems: [{ name: "Fir", kw: 5, ...x }] }), said = async (x: object) => { const r = await one(x); return [r.status, JSON.stringify(await r.json())] as const; };
  expect((await one({ name: "elm", lat: 37.9, lon: -100.9 })).status).toBe(409);
  const unknown = await said({ zip: "00001" }); expect(unknown[0]).toBe(400); expect(unknown[1]).toContain("latitude and longitude");
  expect((await one({})).status).toBe(400);
  const east = await said({ zip: "00001", lat: 38, lon: 100.9 }); expect(east[0]).toBe(400); expect(east[1]).toContain("minus");
  // One roof with a place is enough for all with its ZIP code, in the same list and later.
  const { systems } = await p.ok("POST", "/api/systems", { systems: [{ name: "Ash", zip: "00001", kw: 5 }, { name: "Oak", zip: "00001-1234", kw: 5, lat: 39.5, lon: -99.5 }] }); expect([systems[0].lat, systems[0].lon]).toEqual([39.5, -99.5]);
  const moved = (await p.ok("PATCH", `/api/systems/${s!.id}`, { zip: "00001" })).system; expect([moved.lat, moved.lon, moved.kw]).toEqual([39.5, -99.5, 6]);
  // A corrected ZIP nobody knows keeps the figures on the form, and alone it is refused.
  const kept = (await p.ok("PATCH", `/api/systems/${s!.id}`, { zip: "00007", lat: 39.5, lon: -99.5 })).system; expect([kept.zip, kept.lat]).toEqual(["00007", 39.5]);
  expect((await p.call("PATCH", `/api/systems/${s!.id}`, { zip: "00008" })).status).toBe(400);
  // Another firm's roofs don't help, and are not given away.
  expect((await (await signUp()).post("/api/systems", { systems: [{ name: "Fir", zip: "00001", kw: 5 }] })).status).toBe(400);
});

test("with the table of ZIP codes in the data folder, a ZIP code is enough", async () => {
  const p = await signUp(), row = (z: string, lat: string, lon: string) => `${z}|x|1|2|${lat}|${lon}`, text = ["GEOID|GEOIDFQ|ALAND|AWATER|INTPTLAT|INTPTLONG", row("00002", "40.1234", "-101.5678"), row("00003", "41.5", "-102.5"), "", "not a row"].join("\n");
  expect(() => keepZips(strToU8("name,place\na,b"))).toThrow("GEOID"); expect(zipsKnown()).toBe(false);
  for (const file of [strToU8(text), zipSync({ "gaz.txt": strToU8(text) }), strToU8(text.replaceAll("|", "\t"))]) expect(keepZips(file)).toBe(2);
  const { systems: [s] } = await p.ok("POST", "/api/systems", { systems: [{ name: "Elm", zip: "00002", kw: 5 }] }); expect([s.lat, s.lon]).toEqual([40.12, -101.57]);
  const moved = (await p.ok("PATCH", `/api/systems/${s.id}`, { zip: "00003" })).system; expect([moved.lat, moved.lon]).toEqual([41.5, -102.5]);
  expect((await p.post("/api/systems", { systems: [{ name: "Fir", zip: "00009", kw: 5 }] })).status).toBe(400);
  rmSync(join(env.dataDir, "zip-places.csv")); expect(zipsKnown()).toBe(false);
});

test("many neighbors low at the same time: the page and the claim say the loss may be larger", async () => {
  const run = async (broken: number) => {
    const p = await signUp(), names = ["Elm", "Fir", "Ash", "Oak", "Bay", "Yew", "Box", "Gum"], list = await add(p, ...names);
    await p.ok("POST", "/api/uploads", sending(exportOf(Object.fromEntries(names.map((n, i) => [n, i < broken ? after(70 + i, 0.55) : same]))), list));
    return { s: await stand(p, list[0]!.id), f: (await p.ok("POST", "/api/claims", { site: list[0]!.id })).claim.facts };
  };
  const few = await run(2), many = await run(4);
  expect(few.s.state).toBe("low"); expect([few.s.lowNeighbors, few.f.lowNear]).toEqual([0, 0]);
  expect(many.s.state).toBe("low"); expect([many.s.lowNeighbors, many.f.lowNear]).toEqual([3, 3]);
});

test("photos: images only, and they stay with the visit", async () => {
  const p = await signUp(), { elm } = await town(p, same, 40), { visit } = await p.ok("POST", "/api/visits", { site: elm, state: "visit", visit_on: iso(end) });
  const { file } = await p.ok("POST", "/api/files", upload("roof.png", png)), sheet = (await p.ok("POST", "/api/files", upload("a.csv", "a,b"))).file;
  await p.ok("PATCH", `/api/visits/${visit.id}`, { photos: [file.id] }); expect((await p.call("PATCH", `/api/visits/${visit.id}`, { photos: [sheet.id] })).status).toBe(400);
  expect((await p.call("DELETE", `/api/files/${file.id}`)).status).toBe(409);
  expect((await p.get(`/api/files/${file.id}?view=1`)).headers.get("content-disposition")).toMatch(/^inline/);
});

test("the list as a file", async () => {
  const p = await signUp(); await town(p, after(60, 0.6)); const text = await (await p.get("/api/fleet/file")).text();
  expect(text).toContain("Needs a decision"); expect(text.trim().split(/\r?\n/)).toHaveLength(5);
});
