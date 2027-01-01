import { expect, test } from "vitest";
import { spot } from "@/product/spot";
test("a place is read the way people copy it", () => {
  for (const t of ["38.6, -100.9", " 38.6 -100.9 ", "38.6;-100.9", "38.6,-100.9", "38.6° N, 100.9° W", "38.6\u00b0, \u2212100.9\u00b0"]) expect(spot(t), t).toEqual({ lat: 38.6, lon: -100.9 });
  expect(spot("  ")).toBeNull();
  for (const t of ["38.6", "Main Street", "38.6, -100.9, 4", "-100.9, 38.6", "38.6, -200"]) expect(() => spot(t), t).toThrow();
});
