import { expect, test } from "vitest";
import { iso } from "@/engine/days";
import { signUp, type Person } from "./helpers";
import { add, after, end, exportOf, same, sending, stand } from "./made";

const half = (y: number) => y / 2, load = async (p: Person, houses: Parameters<typeof exportOf>[0], names: string[], days = 1100, last = end) => { const list = await add(p, ...names); await p.ok("POST", "/api/uploads", sending(exportOf(houses, days, last), list)); return (n: string) => stand(p, list.find((x) => x.name === n)!.id); };
const page = async (p: Person, path: string) => { const r = await p.call("GET", path); return r.text(); };

test("a roof that was weak from its first day, or broke in its first year, or has a dead inverter since the start, needs a decision", async () => {
  const p = await signUp(), of = await load(p, { Elm: half, Yew: (y, back) => (1100 - back > 240 ? y / 2 : y), "Ivy Inverter A": half, "Ivy Inverter B": () => 0, Fir: same, Ash: same, Oak: same }, ["Elm", "Yew", "Ivy", "Fir", "Ash", "Oak"]);
  const elm = await of("Elm"); expect(elm).toMatchObject({ group: "decide", state: "weak", guess: "size", since: iso(end - 1099), size: { against: "neighbors", fromStart: true } }); expect(elm.level).toBeGreaterThan(0.45); expect(elm.level).toBeLessThan(0.55);
  const yew = await of("Yew"); expect(yew).toMatchObject({ group: "decide", state: "weak", guess: "part", size: { fromStart: false } }); expect(Math.abs(Date.parse(yew.since) / 864e5 - (end - 1100 + 241))).toBeLessThan(8);
  expect(yew.lostKwh.low).toBeGreaterThan(0);
  const ivy = await of("Ivy"); expect(ivy.group).toBe("decide"); expect(ivy.parts).toMatchObject([{ name: "Inverter B", share: 0, against: "twin" }]);
  for (const n of ["Fir", "Ash", "Oak"]) expect((await of(n)).group).toBe("fine");
});

test("inverters are held against their twins also when nobody else is near", async () => {
  const p = await signUp(), q = (s: number) => (y: number) => y * s, of = await load(p, { "Ivy Inverter A": q(0.5), "Ivy Inverter B": q(0.5), "Ivy Inverter C": () => 0 }, ["Ivy"]);
  expect(await of("Ivy")).toMatchObject({ group: "decide", parts: [{ name: "Inverter C", share: 0 }] });
  // A part that never worked must not hide another one that stops.
  const b = await signUp(), two = await load(b, { "Ivy Inverter A": q(0.5), "Ivy Inverter B": (y, back) => (back < 40 ? y * 0.2 : y * 0.5), "Ivy Inverter C": () => 0, Fir: same, Ash: same, Oak: same }, ["Ivy", "Fir", "Ash", "Oak"]);
  expect((await two("Ivy")).parts.map((x: { name: string }) => x.name).sort()).toEqual(["Inverter B", "Inverter C"]);
  // A new system whose second inverter stopped six days ago.
  const e = await signUp(), young = await load(e, { "Ivy Inverter A": (y, back) => (back > 20 ? null : y * 0.5), "Ivy Inverter B": (y, back) => (back > 20 ? null : back < 6 ? 0 : y * 0.5) }, ["Ivy"]); expect(await young("Ivy")).toMatchObject({ group: "decide", parts: [{ name: "Inverter B", share: 0, since: iso(end - 5) }] });
  // Parts of different size are asked about, and not when the whole roof fits its size.
  const c = await signUp(), third = await load(c, { "Ivy Inverter A": q(0.5), "Ivy Inverter B": q(0.32) }, ["Ivy"]); expect((await third("Ivy")).group).toBe("ask");
  const d = await signUp(), fits = await load(d, { "Ivy Inverter A": q(0.6), "Ivy Inverter B": q(0.4), Fir: same, Ash: same, Oak: same }, ["Ivy", "Fir", "Ash", "Oak"]); expect((await fits("Ivy")).group).toBe("fine");
});

test("just under, at and just over the limits: below 65% a decision, below 85% a question, above it fine", async () => {
  const p = await signUp(), at = (s: number) => (y: number) => y * s, houses = { Elm: at(0.62), Yew: at(0.7), Ivy: at(0.82), Bay: at(0.9), Fir: same, Ash: same, Oak: same, Box: same, Gum: same }, of = await load(p, houses, Object.keys(houses));
  expect((await of("Elm")).group).toBe("decide"); expect((await of("Yew")).group).toBe("ask"); expect((await of("Ivy")).group).toBe("ask"); expect((await of("Bay")).group).toBe("fine");
  expect(await page(p, "/api/fleet/file")).toContain("Check once");
});

test("a roof without neighbors is held against its size, and a young one is judged too", async () => {
  const a = await signUp(), one = await load(a, { Elm: (y) => y * 0.45 }, ["Elm"]); expect(await one("Elm")).toMatchObject({ group: "decide", state: "weak", size: { against: "design" } });
  const b = await signUp(), fine = await load(b, { Elm: same }, ["Elm"]); expect(await fine("Elm")).toMatchObject({ group: "fine" });
  const c = await signUp(), young = (s: number) => (y: number, back: number) => (back > 120 ? null : y * s), of = await load(c, { Elm: young(0.5), Yew: young(1), Fir: same, Ash: same, Oak: same }, ["Elm", "Yew", "Fir", "Ash", "Oak"]);
  expect((await of("Elm")).state).toBe("weak"); expect((await of("Yew")).group).toBe("learning");
});

test("weak roofs do not hide each other, also when half of a town is weak", async () => {
  const p = await signUp(), houses = { Elm: half, Yew: half, Ivy: half, Bay: (y: number) => y * 0.75, Fir: same, Ash: same, Oak: same }, of = await load(p, houses, Object.keys(houses));
  for (const n of ["Elm", "Yew", "Ivy"]) expect(await of(n)).toMatchObject({ group: "decide", state: "weak", size: { level: 0.5 } });
  expect((await of("Bay")).group).toBe("ask"); for (const n of ["Fir", "Ash", "Oak"]) expect((await of(n)).group).toBe("fine");
});

test("a person settles a weak roof once, and it comes back when it falls further", async () => {
  const p = await signUp(), list = await add(p, "Elm", "Fir", "Ash", "Oak"), id = list[0]!.id, put = (b: number, name: string, days = 1100) => p.ok("POST", "/api/uploads", sending(exportOf({ Elm: (y) => y * b, Fir: same, Ash: same, Oak: same }, days), list, name));
  await put(0.6, "a.csv"); await p.ok("POST", "/api/visits", { site: id, state: "explained", why: "It faces north." }); expect((await stand(p, id)).group).toBe("explained");
  await put(0.3, "b.csv", 40); expect((await stand(p, id)).group).toBe("decide");
});

test("figures that stopped long ago are not called fine today", async () => {
  const p = await signUp(), of = await load(p, { Elm: after(50, 0.5), Fir: same, Ash: same, Oak: same }, ["Elm", "Fir", "Ash", "Oak"], 1100, end - 120);
  expect(await of("Elm")).toMatchObject({ group: "decide", state: "low" }); for (const n of ["Fir", "Ash", "Oak"]) expect(await of(n)).toMatchObject({ group: "nodata", state: "old" });
  // A monthly upload is not old: 35 days still count, 36 do not.
  const b = await signUp(), ok = await load(b, { Elm: same, Fir: same }, ["Elm", "Fir"], 1100, end + 1 - 35); expect((await ok("Elm")).group).toBe("fine");
  const c = await signUp(), no = await load(c, { Elm: same, Fir: same }, ["Elm", "Fir"], 1100, end + 1 - 36); expect((await no("Elm")).group).toBe("nodata");
});
