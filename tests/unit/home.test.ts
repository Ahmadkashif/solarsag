import { readFileSync, writeFileSync } from "node:fs";
import { afterEach, expect, test, vi } from "vitest";
import { iso } from "@/engine/days";
import { claimFacts, fleet } from "@/product/fleet";
import { seedSample } from "@/product/seed";
import { db } from "@/server/db";
import { scoped } from "@/server/scoped";

afterEach(() => { vi.useRealTimers(); });
const at = "src/app/sample.json";
/** The home page draws the sample fleet. This keeps the saved picture equal to what the product says. WRITE=1 saves it anew. */
test("the fleet on the home page is the sample fleet", () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-06-15T15:00:00Z") });
  db().prepare("insert into organization (id, name, slug, createdAt) values ('home', 'Home', 'home', ?)").run(new Date().toISOString());
  const ws = { id: "home", data: scoped("home") }; seedSample(ws);
  const f = fleet(ws), s = f.stands.find((x) => x.site.name.startsWith("Delacroix"))!, c = claimFacts(s, f.tracks, "Three Ladders Solar", null);
  const now = {
    fleet: f.stands.map((x) => ({ name: x.site.name.replace(" house", ""), group: x.group, level: x.state === "silent" || x.group === "area" ? 0 : Number.isFinite(x.level) ? Math.round(x.level * 100) / 100 : null, reason: x.odd.length ? "inverter" : x.reason })),
    claim: { firm: c.firm, name: c.name, kw: c.kw, equipment: c.equipment, since: c.since && (typeof c.since === "number" ? iso(c.since) : c.since), day: c.day, made: Math.round(c.lost!.made), normal: Math.round(c.lost!.normal), low: Math.round(c.lost!.low), high: Math.round(c.lost!.high), days: c.lost!.days },
  };
  if (process.env.WRITE) writeFileSync(at, JSON.stringify(now));
  expect(JSON.parse(readFileSync(at, "utf8"))).toEqual(now);
});

test("the published results come from the held-back systems", () => {
  const r = JSON.parse(readFileSync("src/app/results.json", "utf8")); expect(r.side).toBe("held"); expect(r.views.all.systems).toBeGreaterThan(900);
  expect(readFileSync("docs/MEASUREMENTS.md", "utf8")).toContain(`| SolarSag, low output | ${r.views.all.flags.low} | ${r.views.two.flags.low} | ${r.views.none.flags.low} |`);
});
