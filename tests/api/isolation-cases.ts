import { type Person, upload } from "./helpers";
import { add, exportOf, same, sending } from "./made";

let n = 0;
const one = async (p: Person) => { const name = `SECRET-A ${++n}`, [s] = await add(p, name); const { upload: u } = await p.ok("POST", "/api/uploads", sending(exportOf({ [name]: same }, 60 + n), [s!])); return { site: s!.id, upload: u.id as string }; };
/**
 * One line for each address with an id in it. `make` creates the thing as its owner and returns its address.
 * The isolation test tries every method on it from another workspace. A route that is missing here fails the test.
 */
export const cases: Record<string, { make: (p: Person) => Promise<string>; change?: unknown }> = {
  "/api/files/[id]": { make: async (p) => `/api/files/${(await p.ok("POST", "/api/files", upload("secret.csv", "a,b"))).file.id}` },
  "/api/systems/[id]": { make: async (p) => `/api/systems/${(await one(p)).site}`, change: { name: "stolen" } },
  "/api/uploads/[id]": { make: async (p) => `/api/uploads/${(await one(p)).upload}` },
  "/api/visits/[id]": { make: async (p) => `/api/visits/${(await p.ok("POST", "/api/visits", { site: (await one(p)).site, state: "waiting", why: "SECRET-A" })).visit.id}`, change: { why: "stolen" } },
  "/api/claims/[id]": { make: async (p) => `/api/claims/${(await p.ok("POST", "/api/claims", { site: (await one(p)).site })).claim.id}`, change: { part: "stolen" } },
};

/** Routes that do not need a workspace. Everything else must answer 401 to a stranger. */
export const open = ["/api/auth/[...all]", "/api/health", "/api/sample", "/api/billing/webhook", "/api/contact"];
