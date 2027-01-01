import { z } from "zod";
import { addSites, SiteShape, sites } from "@/product/records";
import { showSite } from "@/product/show";
import { plural } from "@/product/words";
import { api } from "@/server/api";

export const GET = api(({ ws }) => ({ systems: sites(ws).map(showSite) }));
/** One system, or a list of them. */
export const POST = api(async ({ ws, body }) => {
  const given = await body(z.object({ systems: z.array(SiteShape).min(1, "Add at least one system.").max(1000, "Add up to 1,000 at a time.") }));
  const made = addSites(ws, given.systems);
  ws.record(made.length === 1 ? "system.added" : "systems.added", made.length === 1 ? made[0]!.name : plural(made.length, "system"));
  return { systems: made.map(showSite) };
});
