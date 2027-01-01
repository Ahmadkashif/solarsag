import { afterEach, expect, test, vi } from "vitest";
import { fleet } from "@/product/fleet";
import { seedSample } from "@/product/seed";
import { scoped } from "@/server/scoped";
import { signUp } from "./helpers";

afterEach(() => { vi.useRealTimers(); });
const WANT: Record<string, [string, string | null]> = {
  Okafor: ["decide", "inverter"], Nakamura: ["decide", "capped"], Petrossian: ["decide", "shade"], Halvorsen: ["decide", "no output"], Tran: ["decide", "no output"], Osei: ["decide", "on and off"], Ferreira: ["decide", "part"], Kowalczyk: ["decide", "part"],
  Delacroix: ["planned", "part"], Ibarra: ["planned", "part"], Quintero: ["planned", "slow"], Whitlock: ["explained", "part"], Castellanos: ["fine", null], Mbeki: ["learning", null], Bramwell: ["area", null], Corrigan: ["area", null], Eastlake: ["area", null], Gustafson: ["area", null],
};
// The sample ends yesterday, whenever that is. It has to make sense in every season.
test.each(["2027-01-01", "2027-02-10", "2027-03-20", "2027-05-01", "2027-06-15", "2027-07-25", "2027-09-05", "2027-10-10", "2027-11-15", "2027-12-20"])("the sample fleet fills every screen on %s", async (day) => {
  const p = await signUp(); vi.useFakeTimers({ toFake: ["Date"], now: new Date(`${day}T15:00:00Z`) });
  const ws = { id: p.ws, data: scoped(p.ws) }; seedSample(ws);
  const got = Object.fromEntries(fleet(ws).stands.map((s) => [s.site.name.replace(" house", ""), [s.group, s.reason]]));
  expect(Object.fromEntries(Object.keys(WANT).map((k) => [k, got[k]]))).toEqual(WANT);
  // What the list of uploads says is what is in them.
  const kept = ws.data.list<{ kwh: string; upload_id: string; month: string }>("output", { limit: 100_000 });
  for (const u of ws.data.list<{ id: string; from_day: string; counts: string }>("upload")) {
    const own = kept.filter((x) => x.upload_id === u.id).flatMap((x) => (JSON.parse(x.kwh) as (number | null)[]).flatMap((v, i) => v === null ? [] : [`${x.month}-${String(i + 1).padStart(2, "0")}`])).sort(), c = JSON.parse(u.counts);
    expect(own.length).toBeGreaterThan(800); expect([c.days, u.from_day]).toEqual([own.length, own[0]]);
  }
  expect(Object.keys(got).filter((k) => !WANT[k] && got[k]![0] !== "fine")).toEqual([]);
}, 60_000);
