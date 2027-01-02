# Status

Version 0.1, January 1, 2027. Each acceptance criterion of `docs/PRODUCT.md`, with its proof.

| # | What must be true | Proof |
|---|---|---|
| 1 | Exports in CSV, Excel, a zip or pasted rows come in, a person checks the columns, blank and 0 stay different | `tests/unit/read.test.ts`; `tests/e2e/journey.spec.ts`, "from sign-up to a repaired roof" and "a zip with hourly power" |
| 2 | Every system says what it is compared with | `tests/api/product.test.ts`, "the product says when a system has no neighbors"; the browser journey reads "3 or more neighbors" |
| 3 | A lasting drop has a start date and a range for kWh and money | `tests/api/product.test.ts`, "a roof that lost part of its array is found, dated and priced as a range"; `docs/MEASUREMENTS.md` |
| 4 | A whole area that drops is said to be down, and no single roof is flagged for it | `tests/api/product.test.ts`, "a whole area that goes quiet is not four faults, and nobody is called fine" |
| 5 | "No production or no data, check the connection first", counted apart | `tests/api/product.test.ts`, "zeros and empty cells"; the second browser journey |
| 6 | Added panels are a new start | `tests/api/product.test.ts`, "added panels are a new start, and a later drop is measured from the new level" |
| 7 | The likely reason shows its facts and is worded as something to check | The system page, read in the browser journey; how often it is right is in `docs/MEASUREMENTS.md` |
| 8 | Inverters or strings are compared with each other and the odd one is named | `tests/api/product.test.ts`, "one inverter that stops is named". **Not measured on real records** |
| 9 | A visit is planned, written up and printed, and what was found replaces the guess | `tests/api/product.test.ts`, "a plan, a visit, what was found and whether the repair worked"; the browser journey |
| 10 | A draft claim states only what was measured, the cause is empty until a person fills it in | `tests/api/product.test.ts`, "a claim holds what was measured and never our guess"; the browser journey |
| 11 | Accounts, roles, invitations, export and deletion work, and workspaces are apart | `tests/api/accounts.test.ts`, `tests/api/isolation.test.ts` on every route, and in the browser |
| 12 | When many neighbors are low at once, the system page and the claim say that the loss may be larger | `tests/api/product.test.ts`, "many neighbors low at the same time"; how the limit was chosen is in `docs/MEASUREMENTS.md` |
| 13 | A system can be placed without any outside table | `tests/api/product.test.ts`, "a place without any table of ZIP codes"; `tests/unit/spot.test.ts`; the browser test "one system: its place from a map, from another system, or from its ZIP code" |
| 14 | "Today" is the day where the firm works | `tests/api/today.test.ts`, with the clock set to 01:00 UTC, when it is still the day before in the US; the browser test "in another time zone" |
| 15 | Production days go by the place of the roof, and the date on a claim does not move with a new time zone | `tests/api/today.test.ts` |
| 16 | Only an owner can delete work that was finished once, or a system or upload behind it. A finished claim that is opened again keeps its finished version | `tests/api/finished.test.ts`; the browser test "from sign-up to a repaired roof" |
| 17 | Results on held-back systems are published with misses and flags, beside the simple rule | `docs/MEASUREMENTS.md`, `/method`; `tests/unit/home.test.ts` fails if the pages show other results |

## Checked from a clean copy, January 1, 2027
The folder was copied without build output, installed from the lock file and run again.

| Check | Result |
|---|---|
| Dependency audit | 0 known problems |
| Types | no errors |
| Unit and API tests | 107 of 107 pass |
| Browser tests, laptop and phone at 360 px, with accessibility checks | 20 of 20 pass |
| Lighthouse, home on a phone | 99 performance in the last check, 100 for the rest |
| Lighthouse, home on a laptop | 100 for all in the last check |
| Lighthouse, other pages in the last check | On a phone: how it works 89, pricing 96, method 95. 100 for everything else |
| Lighthouse, lowest performance over all runs | The computer was busy with other work, and the numbers moved with it. On a phone: home 88, how it works 89, pricing 77, method 69. On a laptop: home 97, pricing 88 |
| Home page size | 219 KB, no picture files |
| File types | CSV, Excel, a zip and pasted rows are read, in `tests/unit/read.test.ts` and the browser tests |
| The sample | Built as if on ten different days through 2027. It came out complete each time |
| Docker | builds, answers its health check, opens the sample, and reads a saved file of ZIP code areas |

## Fixed on January 2, 2027
- **Weak from the first day.** A roof that was half from its first day, or broke in its first year, read as fine, because it was compared only with its own past. It is now also compared with its size and its neighbors from the first days on. Clear gaps are flagged, smaller ones are asked once under "Check once".
- **A dead inverter beside a working one** read as "no clear change" when it never worked. Each inverter is now compared with its usual share and its twins.
- **Old figures read as fine today.** With no figures for more than 35 days a system is listed under "No newer figures", and never under fine. From the eighth day on the headline names the day it speaks of.
- Flags on the same untouched records went from 19 to 22 for 100 systems in a year. Old and new numbers are in `docs/MEASUREMENTS.md`.
- Proof: `tests/api/size.test.ts` and the browser test "roofs that were weak from the first day". Each was seen to fail first.

| Check | Result |
|---|---|
| Types | no errors |
| Unit and API tests | 114 of 114 pass |
| Browser tests, laptop and phone at 360 px, with accessibility checks | 22 of 22 pass |

Docker, Lighthouse and the clean copy were not run again.

## Limits
- **The comparison by size needs the right size.** A wrong panel size looks like a weak roof. Without three neighbors a roof at 60% from its first day is mostly asked about, not flagged.
- **No real portal export has been tried.** The reader is built for the usual shapes of such files and tested on exports we made up. A person checks the columns and names before anything counts.
- **No labeled faults.** The results come from made-up faults laid over real records.
- **Most small losses are missed**: about four of five losses of 10% of the array, and most slow ageing.
- **Many roofs that break at once hide each other.** Neighbors that fail together look like dull weather, so the drop is found later and the loss range is often too small: with 20 of 24 made-up roofs broken within 60 days it held the true loss in fewer than half. The system page and the draft claim say so when more than a third of the neighbors are low.
- **Winter raises flags.** Two of three flags on real records came from November to March, and most were gone within four weeks. The system page says so. It does not know whether it snowed.
- Someone must upload an export each month. A list with no new upload grows old, and the product says which systems have no newer figures.
- With no other systems within 25 miles, faults that come and go are mostly missed.
- The draft claim is a letter with figures. Each maker has its own form and rules. No maker has seen one.
- Systems over 20 kW, trackers, batteries and export limits were not tested.
- Stripe and mail sending have not been tried against the real services.

## Before launch
- [ ] Real exports from at least three portals, with what was found on the roof, from 3 to 5 firms that agree.
- [ ] Lawyer's review of `/privacy`, `/terms` and the wording of the draft claim. The pages are drafts.
- [ ] Trademark search for the name.
- [ ] `CONTACT_EMAIL`, `AUTH_SECRET`, `APP_URL`, `SMTP_URL` and the Stripe keys. Without Stripe keys the app takes no money and says so.
- [ ] Optional: `npm run zips` once on the server (`docker compose exec app npm run zips`), so that a ZIP code alone places a system. It fetches one file of the US Census Bureau into the data folder. Without it people give latitude and longitude once for each ZIP code.
- [ ] An encrypted disk and daily backups on the server.

## Found while using it as a new customer, and fixed
- A system added to a portal last month starts with hundreds of blank rows. Its column was dropped without a word. It is now kept.
- The name "Inverter B" came in as "Inverter b".
- On a phone the list of systems was cut off, and a claim's monthly table lost its last column.
- The list of uploads counted a roof with two inverters twice and called it days. It now says daily figures. The sample's own counts were wrong too.
- "Today" was the day in London. From the evening on, a visit planned for today said "Visit was on". Each workspace now has a time zone, taken from the browser and changeable by an owner.
- The settings for the three Stripe prices had wrong names in `compose.yaml`, so Docker would not have passed them on.
- A list of systems with more than 60 unknown ZIP codes could not be finished.
- Any member could delete a finished claim, a written-up visit, or the readings and the system behind them. Only an owner can now, after a question that says what goes. Opening a finished claim again used to overwrite it. The finished version is now kept.
- The test showed that most drops flagged in winter go away by themselves. The system page now asks whether it has snowed before you send someone.

## Changed in the shared parts
- Each workspace has a time zone (`src/server/zone.ts`, `migrations/0004_zone.sql`). The Workspace and History pages use it, and so do the trial's last day and the name of an export.
- Two tests use a system where the starting version used a note, and the test address has this product's own port. Browser tests run in New York time.

## Usage data
Next.js and the Stripe library can send usage data. Both are switched off, and `tests/api/usage-data.test.ts` fails if that stops being true.
