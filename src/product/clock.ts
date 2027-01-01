import { num } from "../engine/days.ts";
import { zoneOf } from "../server/zone.ts";

/** The time of day of a saved moment where this firm works, as 20:05. */
export const timeOf = (ws: { id: string }, at: string) => new Date(at).toLocaleTimeString("en-US", { timeZone: zoneOf(ws).zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
/** The last day a roof can have figures for. It goes by the place of the roof and not by the office: the sun says the hour there, and no clock runs more than three hours ahead of it. */
export const lastDayAt = (lon: number, now = Date.now()) => num(new Date(now + (lon / 15 + 3) * 3600_000).toISOString().slice(0, 10));
