import { expect, test } from "vitest";
import { num } from "@/engine/days";
import { guess, numberOf, take, whenOf } from "@/engine/read/output";
const rows = (s: string) => s.trim().split("\n").map((l) => l.split(","));
const at = (r: ReturnType<typeof take>, label: string, day: string, part = "") => r.taken.find((t) => t.label === label && t.part === part)?.days.get(num(day));

test("one column for each system, with units in the headings", () => {
  const x = rows("Report,,\nDate,Alder St (kWh),Birch Ave (Wh)\n2026-03-01,12.5,8000\n2026-03-02,0,\n2026-03-03,n/a,9000"), g = guess(x), r = take(x, g);
  expect(g.head).toBe(1); expect(g.columns.map((c) => c.holds)).toEqual(["day", "energy", "energy"]);
  expect(at(r, "Alder St", "2026-03-01")!.kwh).toBe(12.5); expect(at(r, "Birch Ave", "2026-03-01")!.kwh).toBe(8);
  // 0 and "no figure" are different things.
  expect(at(r, "Alder St", "2026-03-02")!.kwh).toBe(0); expect(at(r, "Birch Ave", "2026-03-02")!.kwh).toBeNull(); expect(at(r, "Alder St", "2026-03-03")!.kwh).toBeNull();
});
test("one row for each system and inverter", () => {
  const x = rows("Date,System name,Inverter,Energy produced (kWh)\n03/01/2026,Alder,1,5\n03/01/2026,Alder,2,3\n03/02/2026,Alder,1,6"), r = take(x, { ...guess(x) });
  expect(at(r, "Alder", "2026-03-01", "2")!.kwh).toBe(3); expect(r.taken).toHaveLength(2);
});
test("hourly energy, hourly power and a meter that only goes up", () => {
  const hour = (f: (d: number, h: number) => number, head: string) => rows([`Time,${head}`, ...[1, 2, 3].flatMap((d) => Array.from({ length: 24 }, (_, h) => `2026-03-0${d} ${String(h).padStart(2, "0")}:00,${f(d, h)}`))].join("\n"));
  const sun = (h: number) => (h > 7 && h < 17 ? 1 : 0);
  const e = hour((_, h) => sun(h), "Energy (kWh)"), p = hour((_, h) => 1000 * sun(h), "Power (W)"), t = hour((d, h) => 500 + d * 9 + Math.min(9, Math.max(0, h - 7)), "Lifetime energy (kWh)");
  expect(take(e, guess(e), "A").taken[0]!.days.get(num("2026-03-02"))!.kwh).toBe(9);
  expect(take(p, guess(p), "A").taken[0]!.days.get(num("2026-03-02"))).toEqual({ kwh: 9, peak: 1 });
  const m = take(t, guess(t), "A").taken[0]!.days; expect(m.get(num("2026-03-01"))!.kwh).toBeNull(); expect(m.get(num("2026-03-02"))!.kwh).toBe(9);
});
test("half a day is not a day", () => {
  const x = rows(["Time,Energy (kWh)", ...[1, 2, 3].flatMap((d) => Array.from({ length: d === 3 ? 10 : 24 }, (_, h) => `2026-03-0${d} ${String(h).padStart(2, "0")}:00,1`))].join("\n"));
  expect(take(x, guess(x), "A").taken[0]!.days.get(num("2026-03-03"))!.kwh).toBeNull();
});
test("day first dates, wrong cells and totals are handled", () => {
  const x = rows("Date,Energy (kWh)\n13/03/2026,5\n14/03/2026,x\nTotal,5"), g = guess(x), r = take(x, g, "A");
  expect(g.order).toBe("dmy"); expect(r.wrong).toHaveLength(1); expect(at(r, "A", "2026-03-13")!.kwh).toBe(5);
});
test("used, bought and battery columns are left out", () => {
  const x = rows("Date,Production (kWh),Consumption (kWh),Import (kWh),Battery charge (kWh)\n2026-03-01,5,6,7,8\n2026-03-02,5,6,7,8");
  expect(guess(x).columns.map((c) => c.holds)).toEqual(["day", "energy", "skip", "skip", "skip"]);
});
test("numbers and dates", () => {
  expect(numberOf("1,234.5")).toBe(1234.5); expect(numberOf("12,5")).toBe(12.5); expect(numberOf("12.5 kWh")).toBe(12.5); expect(numberOf("abc")).toBeNull();
  expect(whenOf("Mar 4, 2026")!.day).toBe(num("2026-03-04")); expect(whenOf("2/30/2026")).toBeNull(); expect(whenOf("03/04/26 1:15 PM")!.minute).toBe(795);
});
test("a system added later, or silent the whole time, keeps its column", () => {
  const x = rows(["Date,Alder (kWh),Birch (kWh),Cedar (kWh)", ...Array.from({ length: 700 }, (_, i) => `${new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10)},5,${i > 600 ? 4 : ""},`)].join("\n"));
  expect(guess(x).columns.map((c) => c.holds)).toEqual(["day", "energy", "energy", "energy"]);
});
