import { fleet } from "@/product/fleet";
import { changeSite, dropSite, SiteChange, type SiteRow } from "@/product/records";
import { showSite, showStand } from "@/product/show";
import { api } from "@/server/api";

export const GET = api(({ ws, params }) => { const s = ws.data.get<SiteRow>("site", params.id!, "That system"); return { system: showSite(s), standing: showStand(fleet(ws).stands.find((x) => x.site.id === s.id)!) }; });
export const PATCH = api(async ({ ws, params, body }) => {
  const before = showSite(ws.data.get<SiteRow>("site", params.id!, "That system")), s = showSite(changeSite(ws, params.id!, await body(SiteChange)));
  ws.record("system.changed", s.name, before, s);
  return { system: s };
});
export const DELETE = api(({ ws, params }) => { const s = dropSite(ws, params.id!); ws.record("system.deleted", s.name, showSite(s)); });
