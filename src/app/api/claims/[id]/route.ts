import { versionsOf } from "@/product/finished";
import { changeClaim, ClaimChange, type ClaimRow, dropClaim } from "@/product/records";
import { showClaim, showVersion } from "@/product/show";
import { api } from "@/server/api";

const what = "That claim";
export const GET = api(({ ws, params }) => ({ claim: showClaim(ws.data.get<ClaimRow>("claim", params.id!, what)), versions: versionsOf(ws.data, params.id!).map(showVersion) }));
export const PATCH = api(async ({ ws, params, body }) => {
  const before = showClaim(ws.data.get<ClaimRow>("claim", params.id!, what)), c = showClaim(changeClaim(ws, params.id!, await body(ClaimChange)));
  ws.record(c.state === "final" && before.state !== "final" ? "claim.finished" : before.state === "final" ? "claim.opened again" : "claim.changed", c.facts.name, { ...before, facts: undefined }, { ...c, facts: undefined });
  return { claim: c };
});
export const DELETE = api(({ ws, params }) => { const c = dropClaim(ws, params.id!), s = showClaim(c); ws.record("claim.deleted", s.facts.name, { ...s, facts: undefined }); });
