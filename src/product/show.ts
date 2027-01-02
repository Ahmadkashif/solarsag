import { iso } from "../engine/days.ts";
import { dollars, type Fleet, type Stand } from "./fleet.ts";
import type { Version } from "./finished.ts";
import type { ClaimRow, JobRow, SiteRow, UploadRow } from "./records.ts";

/** What leaves the server. Loss and money are always two figures. */
export const showSite = ({ id, name, place, zip, lat, lon, kw, tilt, azimuth, installed, equipment, rate, note }: SiteRow) => ({ id, name, place, zip, lat, lon, kw, tilt, azimuth, installed, equipment, rate, note });
const whole = (r: { low: number; high: number }) => ({ low: Math.round(r.low), high: Math.round(r.high) });
export const showStand = (s: Stand) => ({
  id: s.site.id, name: s.site.name, group: s.group, oldFigures: s.stale, size: s.size && s.size.tier !== "none" ? { level: Math.round(s.size.level * 100) / 100, against: s.size.by, fromStart: s.size.tier !== "ok" && s.size.born } : null, state: s.state, to: s.end ? iso(s.end) : null, comparedWith: s.basis, neighbors: s.near.length, lowNeighbors: s.lowNear, level: Number.isFinite(s.level) ? Math.round(s.level * 100) / 100 : null, since: s.since === null ? null : iso(s.since),
  lostKwh: s.lost?.days ? whole(s.lost) : null, lostMoney: s.lost?.days ? whole(dollars(s.lost, s.rate)) : null, guess: s.reason, repair: s.back && { worked: s.back.ok, days: s.back.days }, parts: s.odd.map((o) => ({ name: o.name, share: Math.round(o.ratio * 100) / 100, since: iso(o.since), against: o.twin ? "twin" : "its own past" })),
});
export const showFleet = (f: Fleet) => ({ to: f.end === null ? null : iso(f.end), systems: f.stands.map(showStand) });
export const showJob = ({ workspace_id: _, ...j }: JobRow & { workspace_id?: string }) => ({ ...j, seen: JSON.parse(j.seen), photos: JSON.parse(j.photos) as string[] });
export const showClaim = ({ workspace_id: _, ...c }: ClaimRow & { workspace_id?: string }) => ({ ...c, facts: JSON.parse(c.facts), photos: JSON.parse(c.photos) as string[] });
export const showVersion = ({ workspace_id: _, ...v }: Version & { workspace_id?: string }) => ({ ...v, photos: JSON.parse(v.photos) as string[] });
export const showUpload = (u: UploadRow) => ({ id: u.id, file: u.file_name, from: u.from_day, to: u.to_day, counts: JSON.parse(u.counts), added_by: u.added_by, created_at: u.created_at });
