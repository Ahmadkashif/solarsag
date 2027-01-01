import { iso } from "@/engine/days";
import { fleet, seenOf } from "@/product/fleet";
import { addJob, JobShape, jobs } from "@/product/records";
import { showJob } from "@/product/show";
import { api } from "@/server/api";
import { notFound } from "@/server/errors";
import { today } from "@/server/zone";

const SAID = { visit: "visit.planned", waiting: "system.put on wait", explained: "drop.explained", done: "visit.written up" } as const;
export const GET = api(({ ws }) => ({ visits: jobs(ws).map(showJob) }));
export const POST = api(async ({ ws, body }) => {
  const v = await body(JobShape), s = fleet(ws).stands.find((x) => x.site.id === v.site); if (!s) throw notFound("That system");
  const seen = seenOf(s), j = addJob(ws, v, { ...seen, day: s.end ? seen.day : today(ws) }, s.since === null ? "" : iso(s.since));
  ws.record(SAID[v.state], s.site.name);
  return { visit: showJob(j) };
});
