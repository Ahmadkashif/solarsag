import { FirmShape, firmOf, saveFirm } from "@/product/records";
import { api } from "@/server/api";

export const GET = api(({ ws }) => ({ firm: firmOf(ws) }));
export const PUT = api(async ({ ws, body }) => { const old = firmOf(ws); saveFirm(ws, await body(FirmShape)); const now = firmOf(ws); ws.record("firm.changed", now.name, old, now); return { firm: now }; });
