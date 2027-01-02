# SolarSag

Find the home solar systems that make less than they should, since when, why it may be and roughly what it costs. Then prepare the visit or a draft warranty claim.

It is for small home solar installers and firms that look after systems whose installer has closed. It reads the exports of any monitoring portal, as files.

![The fleet, with the roofs that need a decision first, each with its wire below the line of normal output](docs/screenshots/fleet.png)

## Run it
You need Node 24.

```
npm install
npm run dev
```
Open http://127.0.0.1:5250 and press "Open a sample fleet". `npm run seed` makes an account with sample data and prints its password.

With Docker: `docker compose up --build`, then open the same address.

For a real server, copy `.env.example` to `.env` and read the notes in it.

**Optional, once for each server:** `npm run zips` lets people place a system by its ZIP code alone. It fetches one public file of the US Census Bureau and writes the middle of each ZIP code area to the data folder. With Docker: `docker compose exec app npm run zips`. Without it everything works. The app then asks for latitude and longitude, says how to find them, and can copy the place of a system that is already there. If the download fails, save the file by hand and run `npm run zips -- the-file.zip`.

| Command | What it does |
|---|---|
| `npm test` | Unit and API tests |
| `PW_CHANNEL=chrome npm run test:e2e` | Browser tests on laptop and phone sizes |
| `npm run typecheck` | Types |
| `npm run street` | Works out the street on the home page again with the engine |
| `npm run zips` | Optional: lets a ZIP code alone place a system, see above |
| `npm run backup` | Copies the database, files and the made secret to `backups/` |
| `npm run outbox` | Shows messages that were not emailed because no mail server is set |

`/api/health` says whether the app is up. Database changes run by themselves at start.

**To restore:** stop the app, put the files from the backup folder into the data folder and start again.

## What it does
1. You add your systems: name, place and panel size, and tilt and direction if you know them. A list from a spreadsheet works.
2. You download an export from each portal and add it as CSV, Excel, a zip or pasted rows. It shows how it read the columns and which roof each one belongs to. You can correct both. A blank and a zero stay different.
3. It lists the roofs that need a decision, with the share of normal output, the start, the likely reason and a range for the money lost.
4. When a whole area drops together it says so, and sends nobody to a single roof for it.
5. You plan a visit, wait, or write down why it is no fault. A visit has a sheet to print with what to check first.
6. After the visit you write what was found. That replaces the guess.
7. It drafts a warranty claim from the metered figures and your own words. The cause stays empty until a person fills it in.
8. The next export shows whether the output came back after the repair.

## How well does it find a weak roof?
We tested it on the public records of 928 home systems. They were set aside by area before any limit was chosen: 934 in all, of which 6 had too short a record to judge. **Nobody has published which of them had real faults.** So we laid made-up faults of several sizes over the real records, and counted the flags on untouched records apart. The simple way is to look for a roof whose last 30 days are far below the same days a year before.

| | SolarSag | Year-ago rule, under 60% | Under 80% |
|---|---|---|---|
| Flags on untouched records, for 100 systems in a year | 22 (19 without the comparison by size) | 14 | 108 |
| Finds a third of the array out | 99% | 83% | 100% |
| Finds 20% of the array out | 89% | 29% | 99% |
| Finds 10% of the array out | 22% | 11% | 78% |
| Finds new shade that takes 20% of direct sun | 68% | 14% | 93% |

- **A roof that was weak from its first day** is compared with its size and its neighbors. With three neighbors or more, a roof at half was flagged in 73% and asked about in 16%. At 70% it was flagged in 6% and asked about in 60%. This needs the right panel size. These records had been read before, so it is not a blind test.
- **It misses most small losses.** Four of five losses of 10% stay hidden, and so does most slow ageing.
- **Most flags on real records were short.** Two of three came from November to March, and three of four of those were gone within four weeks. That looks like snow, but nobody wrote the cause down. The product says so and suggests to wait.
- The first guess at the reason was right in 100% of full stops, 71 to 87% of clear array losses, and 10 to 21% of slow slides of the small kind.
- **When most roofs of an area break at once, the loss is shown too small.** In made-up towns of 24 roofs the range held the true loss for 97% of the faults found with 9 broken roofs, and 45% with 20. When more than a third of the neighbors are low too, the system page and the draft claim say so.
- With no other systems nearby it does about as well for steady losses, but finds only 28% of faults that come and go, against 96%. Each system says which case it is in.
- Comparing the inverters or strings of one roof was not measured. The public records did not have them.

Details are in `docs/MEASUREMENTS.md`.

## What it does not do
- Connect to an inverter maker's portal. You upload files.
- Say that a system is safe, or tell the owner of a house to do anything.
- Send a claim, or promise that a maker will pay it.
- Use a weather service. The weather comes from your other systems nearby.
- Judge systems over 20 kW, panels that follow the sun, batteries, or systems that limit what they send to the grid. None of these were tested.

**No real portal export has been tried yet.** We built the reader for the usual shapes of such files: one column for each system, one row for each system and day, running totals, and power every few minutes. That is why a person checks the columns before anything counts.

## How records are kept
- Each workspace has a time zone. It comes from the browser that made it, an owner can change it on the Workspace page, and it says when a day ends. Without one it is New York time.
- Every read and write is held to one workspace. Tests try to cross that line on every route.
- Exports are read in the browser and on this server, and sent to no other company.
- Records are plain in the data folder. **Encrypt the server's disk.** They hold customers' names and addresses if you enter them.
- Passwords are hashed. Changes from other websites are refused. Sign-in attempts are limited. Uploads are checked by their contents, not their names.
- An owner can export or delete everything. Sample workspaces go after 24 hours.
- Only an owner can delete a claim that was finished once, a visit that was written up once, a system that has one, or an upload whose readings are behind one. The database sets the mark, and it stays when someone opens the record again.
- When a finished claim is opened again, the finished version is kept and can be read and printed.

## Folders
`src/engine` holds the sums: normal output, the watch for drops, the likely reason, the loss and the reader. It has no web framework in it, and the street on the home page was worked out by the same code. `src/product` connects it to the database. `src/server` is accounts, workspaces, files and billing. `measure` holds the test on public records. `docs/PRODUCT.md` says what the product must do, and `STATUS.md` shows the proof.

## Licence

Copyright (c) 2026 Ahmad Kashif. AGPL-3.0, see `LICENSE`: if you host a changed version for others, you must share your changes. Fonts, data and packages by others keep their own licences, listed in `DATA_LICENSES.md`.
