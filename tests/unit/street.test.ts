import { expect, test } from "vitest";
import saved from "@/app/street.json";
import { KINDS, street } from "../../scripts/street";
test("the home page shows what the engine says today", () => { for (const k of KINDS) expect(street(k, [2, 24, 40])).toEqual([2, 24, 40].map((d) => (saved as Record<string, unknown[]>)[k]![d])); });
