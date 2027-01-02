import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { strToU8, zipSync } from "fflate";
import { iso } from "@/engine/days";
import { after, end, exportOf, same } from "../api/made";
import { checkPage, lastMail, linkIn, newEmail, openMenu, password, signIn, signUp } from "./helpers";

// Each run has its own address, so the sign-up limit does not stop the tests.
test.beforeEach(async ({ context }, info) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": `10.1.${info.workerIndex}.${info.parallelIndex + info.testId.charCodeAt(0) + info.testId.charCodeAt(5)}` });
});
const site = ["/", "/how-it-works", "/pricing", "/method", "/help", "/contact", "/privacy", "/terms", "/sign-up", "/sign-in", "/forgot", "/reset", "/no-such-page"];
const watch = (page: Page, but: RegExp = /^$/) => { const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error" && !but.test(m.text())) errors.push(m.text()); }); return errors; };
const csv = (name: string, text: string) => ({ name, mimeType: "text/csv", buffer: Buffer.from(text) });
const LIST = "Customer\tZIP\tkW\tTilt\tDirection\tInverter\nElm\t00001\t6\t20\tS\tString, 6 kW\nFir\t00001\t6\t20\tS\t\nAsh\t00001\t6\t20\tS\t\nOak\t00001\t6\t20\tS\t\nNo size\t00001\t\t\t\t";
async function addList(page: Page) {
  await page.goto("/app/systems/import");
  await page.getByLabel("Rows with their headings").fill(LIST);
  await page.getByRole("button", { name: "Read these rows" }).click();
  await expect(page.getByText("Row 6: no panel size.")).toBeVisible();
  // Nobody has said yet where this ZIP code is, so it is asked once for all four.
  await expect(page.getByRole("button", { name: "Add 0 systems" })).toBeDisabled();
  await expect(page.getByText("4 systems still without a place.")).toBeVisible();
  await page.getByLabel("ZIP code 00001").fill("37.9"); await expect(page.getByText("Two figures with a comma, such as 38.6, -100.9.")).toBeVisible();
  await page.getByText("How to find latitude and longitude").click(); await checkPage(page); await page.getByLabel("ZIP code 00001").fill("37.9, -100.9");
  await page.getByRole("button", { name: "Add 4 systems" }).click(); await page.waitForURL("**/app/systems");
}
async function read(page: Page, file: { name: string; mimeType: string; buffer: Buffer }) {
  await page.goto("/app/uploads"); await page.getByLabel("The export").setInputFiles(file);
  await expect(page.getByRole("heading", { name: "Check how we read it" })).toBeVisible();
}
const send = async (page: Page) => { await page.getByRole("button", { name: "Add this export" }).click(); await page.waitForURL("**/app/uploads?added=1"); };

test("from sign-up to a repaired roof and a finished claim, with the firm's own files", async ({ page }) => {
  test.setTimeout(300_000);
  const errors = watch(page);
  await signUp(page, "Owner", "Two Vans Solar");
  await expect(page.getByRole("heading", { name: "Let's find the roofs that sag" })).toBeVisible(); await checkPage(page);
  await page.getByRole("link", { name: "Set up your firm" }).click(); await page.waitForURL("**/app/firm");
  await page.getByLabel("Your firm's name").fill("Two Vans Solar"); await page.getByLabel(/What a kWh is worth/).fill("0.20");
  await page.getByRole("button", { name: "Save" }).click(); await page.waitForURL("**/app");
  await addList(page); await checkPage(page);

  // Half of the first roof has been out for 70 days.
  await read(page, csv("all roofs.csv", exportOf({ Elm: after(70, 0.5), Fir: same, Ash: same, Oak: same })));
  await expect(page.getByLabel("System for Fir", { exact: true }).locator("option:checked")).toHaveText("Fir");
  await expect(page.getByText(/4,400 daily figures for 4 systems/)).toBeVisible(); await checkPage(page);
  // A column that is left out can be put back.
  const col = page.getByLabel("Column 2, headed Elm (kWh)"); await col.selectOption("skip"); await expect(page.getByText(/for 3 systems/)).toBeVisible(); await col.selectOption("energy"); await expect(page.getByText(/for 4 systems/)).toBeVisible();
  await send(page); await checkPage(page);

  await page.goto("/app");
  await expect(page.getByRole("heading", { name: "1 system needs a decision" })).toBeVisible();
  await expect(page.locator(".roof")).toHaveCount(1); await expect(page.locator(".roof")).toContainText(/Elm.*Makes 5\d% of normal/); await expect(page.locator(".roof .cost")).toContainText(/\$\d+ to \$\d+/); await checkPage(page);
  const got = page.waitForEvent("download"); await page.getByRole("link", { name: "Download the list" }).click();
  expect(readFileSync(await (await got).path(), "utf8")).toContain("Elm,Needs a decision");
  await page.getByRole("link", { name: "Elm" }).click(); await page.waitForURL("**/systems/*");
  await expect(page.getByRole("heading", { name: "Most likely: part of the array is out" })).toBeVisible();
  await expect(page.getByText("3 or more neighbors", { exact: true })).toBeVisible(); await checkPage(page);

  await page.getByLabel("Day of the visit").fill(iso(end)); await page.getByLabel("Who goes").fill("Mo");
  await page.getByRole("button", { name: "Plan the visit" }).click(); await page.waitForURL("**/visits/*");
  await expect(page.getByRole("heading", { name: "Check first" })).toBeVisible(); await expect(page.getByText("This sheet does not say that the system is safe.")).toBeVisible(); await checkPage(page);
  await page.getByLabel("Photo", { exact: true }).setInputFiles({ name: "roof.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64") });
  await page.getByRole("button", { name: "Add photo" }).click(); await expect(page.getByAltText("Photo 1 from the visit")).toBeVisible();
  await page.getByLabel("What was it?").selectOption("Breaker, fuse or disconnect"); await page.getByLabel("What you saw, measured and did").fill("String 2 read 0 A. The fuse was blown. Replaced it."); await page.getByLabel("Working again since").fill(iso(end - 30));
  await page.getByRole("button", { name: "Save what was found" }).click(); await expect(page.getByRole("heading", { name: "What was found", exact: true })).toBeVisible(); await checkPage(page);

  // The claim carries what the person wrote, and the shortfall as two figures.
  await page.getByRole("button", { name: "Draft a warranty claim" }).click(); await page.waitForURL("**/claims/*");
  const paper = page.locator("article"); await expect(paper).toContainText("The fuse was blown"); await expect(paper).toContainText(/The shortfall is [\d,]+ to [\d,]+ kWh/); await expect(paper).not.toContainText(/likely|guess/i); await checkPage(page);
  await page.getByRole("button", { name: "Mark as finished" }).click(); await expect(page.getByText("Fill in who the claim goes to first.")).toBeVisible();
  await page.getByLabel("Who it goes to").fill("The maker's warranty desk"); await page.getByLabel("Part you claim for").fill("String fuse holder"); await page.getByLabel("What you ask for").fill("A new holder.");
  await page.getByRole("button", { name: "Save the claim" }).click(); await expect(paper).toContainText("Claim for String fuse holder");
  await page.getByRole("button", { name: "Mark as finished" }).click(); await expect(page.getByText("Finished by Owner.")).toBeVisible(); await checkPage(page);
  // Opened again and changed: the finished version stays. An owner is asked first before it is deleted.
  await page.getByRole("button", { name: "Open it again" }).click(); await expect(page.getByRole("heading", { name: "Finished before" })).toBeVisible();
  await page.getByLabel("Part you claim for").fill("Fuse"); await page.getByRole("button", { name: "Save the claim" }).click(); await expect(paper).toContainText("Claim for Fuse"); await checkPage(page);
  await page.getByRole("link", { name: /, by Owner$/ }).click(); await expect(page.getByRole("heading", { name: "Earlier version of a claim" })).toBeVisible(); await expect(paper).toContainText("Claim for String fuse holder"); await checkPage(page);
  await page.getByRole("link", { name: "See it as it is now" }).click(); await page.getByRole("button", { name: "Delete claim" }).click(); await expect(page.getByText(/1 earlier finished version of it will go too/)).toBeVisible(); await checkPage(page); await page.getByRole("button", { name: "Keep it" }).click();
  await page.getByRole("button", { name: "Mark as finished" }).click(); await expect(page.getByText("Finished by Owner.")).toBeVisible();

  // The next export shows the roof back at its old level.
  await read(page, csv("last month.csv", exportOf({ Elm: same, Fir: same, Ash: same, Oak: same }, 31))); await send(page);
  await page.goto("/app"); await expect(page.getByRole("heading", { name: "Nothing needs a decision" })).toBeVisible(); await checkPage(page);
  await page.goto("/app/history"); await expect(page.getByText("Claim finished").first()).toBeVisible(); await checkPage(page);
  expect(errors.filter((e) => !/400/.test(e))).toEqual([]);
});

test("a zip with hourly power, day-first dates, two inverters and a roof without data", async ({ page }) => {
  test.setTimeout(240_000);
  await signUp(page, "Owner", "Second Solar"); await addList(page);
  const day = (n: number) => { const [y, m, d] = iso(n).split("-"); return `${d}/${m}/${y}`; }, rows = ["When,Elm inverter A (W),Elm inverter B (W)"];
  for (let d = end - 20; d <= end; d++) for (let h = 0; h < 24; h++) { const s = h > 7 && h < 17 ? 1500 : 0; rows.push(`${day(d)} ${String(h).padStart(2, "0")}:00,${s},${d > end - 6 ? 0 : s}`); }
  await read(page, { name: "june.zip", mimeType: "application/zip", buffer: Buffer.from(zipSync({ "about.csv": strToU8("About,This\nMade,June"), "power.csv": strToU8(rows.join("\n")) })) });
  await page.getByLabel("Which file in the zip?").selectOption({ label: "power.csv" });
  await page.getByLabel(/^Dates such as/).selectOption("dmy");
  await expect(page.getByText("Rows are 60 minutes apart")).toBeVisible(); await expect(page.getByLabel(/^Name of the inverter or string, for Elm inverter B/)).toHaveValue("Inverter B"); await checkPage(page); await send(page);
  await page.goto("/app/systems"); await page.getByRole("link", { name: "Elm" }).click(); await page.waitForURL("**/systems/*");
  await expect(page.getByRole("rowheader", { name: "Inverter B" })).toBeVisible(); await expect(page.getByRole("row", { name: /Inverter B/ })).toContainText("Nothing, since"); await checkPage(page);
  // A pasted export, in which one roof's cells are empty for a week.
  await page.goto("/app/uploads"); await page.getByText("Paste rows instead").click(); await page.getByLabel("Rows with their headings").fill(exportOf({ Fir: after(7, null), Ash: same, Oak: same }, 800));
  await page.getByRole("button", { name: "Read these rows" }).click(); await expect(page.getByText(/7 daily figures missing, which is not the same as zero/)).toBeVisible(); await send(page);
  await page.goto("/app"); const fir = page.locator(".roof", { hasText: "Fir" }); await expect(fir).toContainText("No production or no data for 7 days. Check the connection first.");
  // Someone knows why.
  await fir.getByRole("link", { name: "Fir" }).click(); await page.waitForURL("**/systems/*"); await expect(page.getByText("The export has no figures for these days")).toBeVisible();
  await page.getByLabel("It is no fault").check(); await page.getByLabel("Why is it no fault?").fill("New router next week."); await page.getByRole("button", { name: "Mark as explained" }).click();
  await expect(page.getByRole("heading", { name: "What was decided" })).toBeVisible(); await checkPage(page);
});

test("the street on the home page answers", async ({ page }) => {
  const errors = watch(page); await page.goto("/");
  const ours = page.locator(".ours").first(), day = page.getByRole("slider");
  await expect(ours).toContainText("House 3 makes 64% of normal"); await day.fill("5"); await expect(ours).toContainText("Nothing yet");
  await page.getByText("The internet drops").click(); await expect(ours).toContainText("no production or no data"); await expect(ours).toContainText("the roof may be working");
  await page.getByText("The whole street goes down").click(); await expect(ours).toContainText("The whole street is down"); await checkPage(page);
  await page.getByText("A tree grows").click(); await expect(ours).toContainText("Something new casts shade"); expect(errors).toEqual([]);
});

test("every screen of the sample opens, fits and is accessible", async ({ page }) => {
  test.setTimeout(300_000);
  const errors = watch(page); await page.goto("/");
  await page.getByRole("button", { name: "Open a sample fleet" }).first().click(); await page.waitForURL("**/app");
  await expect(page.getByText("These systems, names and places are made up.")).toBeVisible();
  const get = async <T,>(path: string) => (await (await page.request.get(path)).json()) as T, ids = (l: { id: string }[]) => l.map((x) => x.id);
  const all = (await get<{ systems: { id: string; group: string }[] }>("/api/fleet")).systems, kinds = [...new Map(all.map((s) => [s.group, s.id])).values()], need = all.filter((s) => s.group === "decide").map((s) => s.id), visits = ids((await get<{ visits: { id: string; state: string }[] }>("/api/visits")).visits.filter((v) => v.state === "visit" || v.state === "done")), claims = ids((await get<{ claims: { id: string }[] }>("/api/claims")).claims);
  for (const path of ["/app", "/app/systems", "/app/systems/import", "/app/uploads", "/app/visits", "/app/claims", "/app/firm", "/app/settings", "/app/history", ...new Set([...kinds, ...need].map((id) => `/app/systems/${id}`)), ...visits.map((id) => `/app/visits/${id}`), ...claims.map((id) => `/app/claims/${id}`)]) { expect((await page.goto(path))!.status(), path).toBe(200); await checkPage(page); }
  await page.goto("/app"); const shut = page.locator(".group:not([open]) > summary"); while (await shut.count()) await shut.first().click(); await checkPage(page);
  expect(errors).toEqual([]);
});

test("invite, reset the password, export and delete", async ({ page, browser }) => {
  const email = await signUp(page), guest = newEmail("guest");
  await page.goto("/app/settings");
  await page.getByLabel("Email of the person to invite").fill(guest);
  await page.getByRole("button", { name: "Invite", exact: true }).click();
  await expect(page.getByText(guest)).toBeVisible();
  const other = await browser.newContext(), theirs = await other.newPage();
  await theirs.goto(linkIn(lastMail(guest)));
  await expect(theirs.getByRole("heading", { name: "Join Corner Shop" })).toBeVisible();
  await checkPage(theirs);
  await theirs.getByLabel("Your name").fill("Guest"); await theirs.getByLabel("Password").fill(password);
  await theirs.getByRole("button", { name: "Create account and join" }).click();
  await theirs.waitForURL("**/app");
  await theirs.goto("/app/settings");
  await expect(theirs.getByRole("button", { name: "Delete workspace" })).toHaveCount(0);
  await other.close();
  await page.goto("/app"); await openMenu(page);
  await page.getByRole("button", { name: "Sign out" }).click(); await page.waitForURL("**/");
  await page.goto("/forgot"); await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send me a link" }).click();
  await expect(page.getByText("a link is on its way")).toBeVisible();
  await page.goto(linkIn(lastMail(email)));
  await page.getByLabel("New password").fill("a brand new password");
  await page.getByRole("button", { name: "Save new password" }).click();
  await page.waitForURL("**/sign-in?reset=1");
  await signIn(page, email, "a brand new password");
  for (const path of ["/app/account", "/app/settings"]) { await page.goto(path); await checkPage(page); }
  const zip = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download everything" }).click();
  expect((await zip).suggestedFilename()).toMatch(/\.zip$/);
  await page.getByRole("button", { name: "Delete workspace" }).click();
  await page.getByRole("button", { name: "Yes, delete workspace" }).click();
  await page.waitForURL("**/welcome");
});

test("on a phone the links are behind one Menu button, and the contact form sends", async ({ page }, info) => {
  await page.goto("/");
  const button = page.getByRole("button", { name: "Menu", exact: true }), link = page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Help" });
  if (info.project.name === "phone") {
    await expect(link).toBeHidden(); expect((await page.locator("header").boundingBox())!.height).toBeLessThan(80);
    await button.click(); await checkPage(page); await page.keyboard.press("Escape"); await expect(link).toBeHidden(); await expect(button).toBeFocused(); await button.click();
  } else await expect(button).toBeHidden();
  await link.click(); await page.waitForURL("**/help"); await page.goto("/contact");
  await page.getByLabel("Your name").fill("Sam"); await page.getByLabel("Email").fill("sam@example.com"); await page.getByLabel("Message", { exact: true }).fill("Hello there");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Your message is saved")).toBeVisible();
});

test("one system: its place from a map, from another system, or from its ZIP code", async ({ page }) => {
  await signUp(page, "Owner", "Places Solar");
  const add = async (name: string, fill: () => Promise<unknown>) => { await page.goto("/app/systems"); const open = page.locator("details", { hasText: "Add one system" }).first(); if (!(await open.getAttribute("open") !== null)) await page.getByText("Add one system").click(); await page.getByLabel("Name", { exact: true }).fill(name); await page.getByLabel("Panel size, kW").fill("6"); await fill(); await page.getByRole("button", { name: "Add system" }).click(); };
  await add("Elm", async () => {}); await expect(page.getByText("Give the latitude and longitude, or a ZIP code we know.")).toBeVisible(); await checkPage(page);
  await add("Elm", () => page.getByLabel("Latitude and longitude").fill("38.6, -100.9")); await page.waitForURL("**/systems/*-*");
  await add("Fir", () => page.getByLabel("Or the same place as").selectOption("Elm")); await page.waitForURL("**/systems/*-*");
  await page.getByText("System details").click(); await expect(page.getByLabel("Latitude and longitude")).toHaveValue("38.6, -100.9"); await checkPage(page);
  // The same server with the table in its data folder.
  writeFileSync(".e2e-data/zip-places.csv", "00002,40.12,-101.57");
  try { await add("Ash", () => page.getByLabel("ZIP code").fill("00002")); await page.waitForURL("**/systems/*-*"); await page.getByText("System details").click(); await page.getByText("More about this roof").click({ trial: true }); await expect(page.getByLabel("Latitude and longitude")).toHaveValue("40.12, -101.57"); await checkPage(page); }
  finally { rmSync(".e2e-data/zip-places.csv"); }
});

test.describe("in another time zone", () => {
  test.use({ timezoneId: "America/Denver" });
  test("a new workspace takes the browser's time zone, and its owner can change it", async ({ page }) => {
    await signUp(page, "Owner", "Mountain Solar"); await page.goto("/app/settings");
    const zone = page.getByRole("combobox", { name: "Time zone" }); await expect(zone).toHaveValue("America/Denver"); await checkPage(page);
    await zone.selectOption("America/Los_Angeles"); await page.getByRole("button", { name: "Save time zone" }).click(); await expect(page.getByText("Saved.")).toBeVisible();
    await page.reload(); await expect(zone).toHaveValue("America/Los_Angeles");
    await page.goto("/app/history"); await expect(page.getByText("Times are in America/Los Angeles time.")).toBeVisible(); await expect(page.getByText("Time zone changed")).toBeVisible();
  });
});

test("wrong password says so", async ({ page }) => {
  await page.goto("/sign-in"); await page.getByLabel("Email").fill("nobody@example.com"); await page.getByLabel("Password").fill("not the password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Invalid email or password" })).toBeVisible();
});

test("every public page is accessible and fits the screen", async ({ page }) => {
  for (const path of site) { await page.goto(path); await checkPage(page); }
  // Next.js puts the not-found page into every other page, so it names nobody and says nothing about the product.
  const lost = await page.request.get("/no-such-page");
  expect(lost.status()).toBe(404);
  const html = await lost.text();
  expect(html).toContain("<title>Page not found</title>");
  expect(html).not.toContain("SolarSag");
});

test("roofs that were weak from the first day, one question, and figures that are old", async ({ page }, info) => {
  test.setTimeout(240_000);
  const errors = watch(page), pic = async (name: string) => { if (process.env.PICS) await page.screenshot({ path: `${process.env.PICS}/${info.project.name}-${name}.png`, fullPage: true }); };
  await signUp(page, "Owner", "Third Solar");
  await page.goto("/app/systems/import"); await page.getByLabel("Rows with their headings").fill(["Customer\tZIP\tkW\tTilt\tDirection", ...["Elm", "Yew", "Ivy", "Bay", "Fir", "Ash", "Oak"].map((n) => `${n}\t00001\t6\t20\tS`)].join("\n"));
  await page.getByRole("button", { name: "Read these rows" }).click(); await page.getByLabel("ZIP code 00001").fill("37.9, -100.9"); await page.getByRole("button", { name: "Add 7 systems" }).click(); await page.waitForURL("**/app/systems");
  const half = (y: number) => y / 2, houses = { Elm: half, Yew: (y: number, back: number) => (1100 - back > 240 ? y / 2 : y), "Ivy inverter A": half, "Ivy inverter B": () => 0, Bay: (y: number) => y * 0.75, Fir: same, Ash: same, Oak: same };
  await read(page, csv("all.csv", exportOf(houses))); await send(page);
  await page.goto("/app"); await expect(page.getByRole("heading", { name: "3 systems need a decision" })).toBeVisible();
  await expect(page.locator(".roof", { hasText: "Elm" })).toContainText(/Makes (49|50|51)% of what its neighbors make for each kW, since its first figures/);
  await expect(page.locator(".roof", { hasText: "Ivy" })).toContainText(/Inverter B gives nothing/i);
  await expect(page.getByText(/^Check once/).first()).toBeVisible(); await expect(page.getByText(/Steady, but it makes only 7\d% of what its neighbors make/)).toBeVisible(); await checkPage(page); await pic("weak-list");
  await page.getByRole("link", { name: "Elm" }).click(); await page.waitForURL("**/systems/*");
  await expect(page.getByText("Is 6 kW the right size?")).toBeVisible(); await expect(page.getByRole("heading", { name: /a part that never worked, or a wrong size in the record/ })).toBeVisible(); await checkPage(page); await pic("weak-elm");
  await page.goto("/app"); await page.getByRole("link", { name: "Yew" }).click(); await page.waitForURL("**/systems/*"); await expect(page.getByRole("heading", { name: "Most likely: part of the array is out" })).toBeVisible(); await checkPage(page); await pic("weak-yew");
  await page.goto("/app"); await page.getByRole("link", { name: "Ivy" }).click(); await page.waitForURL("**/systems/*"); await expect(page.getByRole("row", { name: /Inverter B/i })).toContainText(/Nothing, since/); await expect(page.getByText(/Began about \w+ \d+, 202\d/)).toBeVisible(); await expect(page.getByText(/If this one has fewer panels/)).toHaveCount(0); await checkPage(page); await pic("weak-ivy");
  // The question is settled once, and then it is quiet.
  await page.goto("/app"); await page.getByRole("link", { name: "Bay" }).click(); await page.waitForURL("**/systems/*"); await expect(page.getByRole("heading", { name: "Check this once" })).toBeVisible(); await checkPage(page); await pic("ask-bay");
  await page.getByLabel("Why is it no fault?").fill("It faces east."); await page.getByRole("button", { name: "Mark as explained" }).click(); await expect(page.getByRole("heading", { name: "What was decided" })).toBeVisible();
  await page.goto("/app"); await expect(page.getByText(/Steady, but it makes only/)).toHaveCount(0);

  // Another firm's last export is four months old.
  await openMenu(page); await page.context().clearCookies(); await signUp(page, "Other", "Fourth Solar"); await addList(page);
  await read(page, csv("old.csv", exportOf({ Elm: same, Fir: same, Ash: same, Oak: same }, 1100, end - 120))); await send(page);
  await page.goto("/app"); await expect(page.getByRole("heading", { name: /^The figures stop on / })).toBeVisible(); await expect(page.getByText("These figures are 121 days old.")).toBeVisible(); await expect(page.getByText(/Nothing needs a decision|Making what they should: [1-9]/)).toHaveCount(0); await checkPage(page); await pic("old-list");
  await page.getByRole("link", { name: "Fir", exact: true }).first().click(); await page.waitForURL("**/systems/*"); await expect(page.getByText(/Nobody can tell how it stands today/)).toBeVisible(); await checkPage(page); await pic("old-fir");
  expect(errors.filter((e) => !/400/.test(e))).toEqual([]);
});
