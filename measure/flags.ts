/** node measure/flags.ts <dir with split.json> <tune|held>: when the flags on untouched records came, and how long they stayed. Written after the scoring, changes nothing in it. */
import { neighbours, trackFleet } from "../src/engine/expect.ts";
import { look } from "../src/engine/watch.ts";
import { load } from "./load.ts";
const [dir, side] = process.argv.slice(2) as [string, string], U = load(dir, side), T = trackFleet(U, Math.max(...U.map((u) => u.first + u.kwh.length - 1)), neighbours(U)), F: { month: number; weeks: number; back: boolean }[] = [];
T.forEach((t, i) => {
  const u = U[i]!, end = u.first + u.kwh.length - 1; if (!Number.isFinite(t.ready) || t.ready + 90 > end) return;
  let calm = 99, open: (typeof F)[number] | null = null;
  for (let d = t.ready; d <= end; d += 7) {
    if (look(t, d).state === "low") { if (calm >= 5) F.push((open = { month: new Date(d * 864e5).getUTCMonth(), weeks: 0, back: false })); calm = 0; if (open) open.weeks++; }
    else if (++calm === 5 && open) { open.back = true; open = null; }
  }
});
const winter = (f: { month: number }) => f.month >= 10 || f.month <= 2, soon = (f: { weeks: number; back: boolean }) => f.back && f.weeks <= 4, say = (what: string, l: typeof F) => console.log(what, l.length, "gone within four weeks", l.filter(soon).length, "over twelve weeks", l.filter((f) => f.weeks > 12).length);
say("all", F); say("November to March", F.filter(winter)); say("April to October", F.filter((f) => !winter(f)));
