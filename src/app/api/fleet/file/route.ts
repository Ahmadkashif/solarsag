import { iso } from "@/engine/days";
import { dollars, fleet } from "@/product/fleet";
import { BASIS, REASONS } from "@/product/words";
import { api, download } from "@/server/api";
import { csv } from "@/server/export";

const SAY = { decide: "Needs a decision", ask: "Check once", planned: "Visit planned or waiting", area: "The whole area is down", checking: "Repaired, being checked", explained: "Explained", nodata: "No newer figures", learning: "Still learning", fine: "Making what it should" };
const HEAD = ["System", "Standing", "Figures to", "Made against normal", "Compared with", "Low since", "kWh lost, low", "kWh lost, high", "Money lost, low", "Money lost, high", "Likely reason, to check on site", "Inverter or string", "Against its size"];
export const GET = api(({ ws }) => {
  const f = fleet(ws), rows = f.stands.map((s) => { const l = s.lost?.days ? s.lost : null, m = l && dollars(l, s.rate); return Object.fromEntries([s.site.name, SAY[s.group], s.end ? iso(s.end) : "", Number.isFinite(s.level) ? `${Math.round(s.level * 100)}%` : "", s.end ? BASIS[s.basis].short : "", s.since === null ? "" : iso(s.since), l ? Math.round(l.low) : "", l ? Math.round(l.high) : "", m ? Math.round(m.low) : "", m ? Math.round(m.high) : "", s.reason ? REASONS[s.reason].name : "", (s.odd.length ? s.odd : s.uneven).map((o) => o.name).join("; "), s.size && s.size.tier !== "none" ? `${Math.round(s.size.level * 100)}% of ${s.size.by === "neighbors" ? "its neighbors, for each kW" : "a clear day by design"}` : ""].map((v, i) => [HEAD[i]!, v])); });
  return download(csv(HEAD, rows), `Fleet ${f.end === null ? "" : iso(f.end)}.csv`.replace(" .", "."), "text/csv; charset=utf-8");
});
