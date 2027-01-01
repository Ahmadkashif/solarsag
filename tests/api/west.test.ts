import { afterEach, expect, test, vi } from "vitest";
import { type Person, signUp } from "./helpers";
import { add } from "./made";

afterEach(() => { vi.useRealTimers(); });
// It is already January 15 in Tokyo, and still January 14 in Chicago. A workspace that moves there keeps the days it saved.
const SAVED = "2027-01-15", TODAY = "2027-01-14";
const at = (now: string) => vi.useFakeTimers({ toFake: ["Date"], now: new Date(now) });
const answer = async (r: Response) => [r.status, r.ok ? "" : (await r.json()).error];
const move = (p: Person, zone: string) => p.ok("PUT", "/api/workspace/zone", { zone });

test("after a move west, a repair that is saved already can still be written up", async () => {
  at("2027-01-14T20:00:00Z");
  const p = await signUp(); await move(p, "Asia/Tokyo");
  const [s] = await add(p, "Elm"), { visit } = await p.ok("POST", "/api/visits", { site: s!.id, state: "visit", visit_on: SAVED });
  const put = async (x: object) => answer(await p.call("PATCH", `/api/visits/${visit.id}`, x)), done = (found: string, fixed_on: string | null = SAVED) => put({ state: "done", cause: "Shade", found, fixed_on });
  expect(await done("A branch.")).toEqual([200, ""]); await move(p, "America/Chicago");
  expect([await done("Two branches."), await put({ photos: [] })]).toEqual([[200, ""], [200, ""]]);
  const AHEAD = [400, "The repair can't be in the future."];
  expect([await done("Two branches.", "2027-01-16"), await done("Two branches.", TODAY), await done("Two branches.")]).toEqual([AHEAD, [200, ""], AHEAD]);
});

test("after a move west, a repair that is new is still checked", async () => {
  at("2027-01-14T20:00:00Z");
  const p = await signUp(); await move(p, "America/Chicago");
  const [s] = await add(p, "Elm"), { visit } = await p.ok("POST", "/api/visits", { site: s!.id, state: "visit", visit_on: TODAY });
  expect(await answer(await p.call("PATCH", `/api/visits/${visit.id}`, { state: "done", cause: "Shade", found: "A branch.", fixed_on: SAVED }))).toEqual([400, "The repair can't be in the future."]);
});
