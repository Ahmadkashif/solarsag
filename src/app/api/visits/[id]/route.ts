import { changeJob, dropJob, JobChange, type JobRow, type SiteRow } from "@/product/records";
import { showJob } from "@/product/show";
import { api } from "@/server/api";

const what = "That visit";
export const GET = api(({ ws, params }) => ({ visit: showJob(ws.data.get<JobRow>("job", params.id!, what)) }));
export const PATCH = api(async ({ ws, params, body }) => {
  const before = showJob(ws.data.get<JobRow>("job", params.id!, what)), j = showJob(changeJob(ws, params.id!, await body(JobChange)));
  ws.record(j.state === "done" && before.state !== "done" ? "visit.written up" : "visit.changed", ws.data.find<SiteRow>("site", j.site_id)?.name, before, j);
  return { visit: j };
});
export const DELETE = api(({ ws, params }) => { const j = dropJob(ws, params.id!); ws.record("visit.deleted", ws.data.find<SiteRow>("site", j.site_id)?.name, showJob(j)); });
