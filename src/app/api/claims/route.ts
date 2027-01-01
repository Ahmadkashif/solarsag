import { claimFacts, fleet } from "@/product/fleet";
import { addClaim, claims, ClaimShape, firmOf, type JobRow } from "@/product/records";
import { showClaim } from "@/product/show";
import { api } from "@/server/api";
import { notFound, Oops } from "@/server/errors";

export const GET = api(({ ws }) => ({ claims: claims(ws).map(showClaim) }));
export const POST = api(async ({ ws, body }) => {
  const v = await body(ClaimShape), f = fleet(ws), s = f.stands.find((x) => x.site.id === v.site); if (!s) throw notFound("That system");
  if (!f.tracks.has(s.site.id)) throw new Oops(400, "There are no readings for this system yet, so there is nothing measured to put in a claim.");
  const job = v.job ? ws.data.get<JobRow>("job", v.job, "That visit") : null; if (job && job.site_id !== s.site.id) throw notFound("That visit");
  const c = addClaim(ws, s.site.id, job, claimFacts(s, f.tracks, firmOf(ws).name, job)); ws.record("claim.drafted", s.site.name);
  return { claim: showClaim(c) };
});
