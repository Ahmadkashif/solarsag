# How well it works

## Written down before the held-back systems were opened (January 1, 2027)

**Data.** Daily output of home solar systems from PVDAQ, a public dataset of the US national laboratory now called NLR (see `DATA_LICENSES.md`). 1,409 systems of 20 kW or less with at least three years of records. No fault labels were found in it. Nothing that names or places a system is in this repository.

**Split.** By area, before any output was downloaded, so that neighbors stay on one side. Three systems whose files or file lists had been looked at before the split fell on the held-back side. They were moved to the tuning side and are not used in scoring the held-back side, as a system or as a neighbor. That leaves 475 systems to tune on and 934 held back. All limits below were chosen on the tuning side only.

**Choices.**
- A drop is flagged when output over 21 reporting days is more than 16% below normal, or more than three times the system's own scatter if that is larger. The limit is wider in the months of low sun, up to 1.6 times.
- It must still be low a week later. About half of normal or less for 14 days is flagged without that wait.
- With neighbors, the system's own best days must agree, at 0.7 of the limit.
- Normal output comes from the same time of year in up to three earlier years, corrected for each day's weather. Ordinary ageing is set at 0.7% a year.
- The range for lost kWh allows an error of 7% of normal output with three or more neighbors, 9% with one or two, 12% with none, plus the daily scatter.

**Made-up faults and their sizes.** Full stop. Part of the array lost: 10, 20, 33 and 50%. Output capped 30 or 50% below a clear day. Shade of 20 or 40% of the direct sun, growing over 60 days. Dirt reaching 10 or 20% in 120 days. Ageing of 3 or 8% a year. Good days and nearly dead days in turns. Thirty days without data, as a trap. They start on random days (up to two for each system) after a year that was steady by a plain test: the last 30 days within 15% of the same days a year before.

**Compared with.** The last 30 days under 80% of the same days a year before, checked weekly. The same rule at 70 and 60%, because the 80% rule raises many more flags. And an alert after three days of zeros, like a portal's.

**Scored three ways.** With all neighbors within 40 km, with the nearest two, and with none.

**One change after the first writing, before any held-back output was read.** While building the made-up sample fleet we saw three faults in the method: failures that come and go were never flagged, a neighbor's fault could look like added panels, and peak power was compared across seasons. We fixed all three, tried them on the tuning side again, and added the "in turns" fault to the list. The held-back files were still downloading and had not been opened by anyone or anything but the download script. No limit above was changed.

## Results on the held-back systems (January 1, 2027, scored once)

934 systems held back, 928 of them with enough record to judge, 6,237 system years. 798 had three neighbors or more, 72 had one or two, 64 had none. Every made-up fault was laid over the same real days for all rules.

### Flags on records we did not touch
Comparing each roof with its own past only. The comparison by size came later and has its own part below. New flags for every 100 systems in a year. There are no fault labels, so nobody knows how many of these are false alarms.

| | All neighbors | Two at most | No neighbors |
|---|---|---|---|
| SolarSag, low output | 19 | 22 | 19 |
| SolarSag, no production or no data | 35 | 35 | 35 |
| SolarSag, the whole area is down | 17 | 12 | 0 |
| Year-ago rule, under 80% | 108 | 107 | 107 |
| Year-ago rule, under 70% | 41 | 41 | 41 |
| Year-ago rule, under 60% | 14 | 14 | 14 |

The alert after three days of zeros raised almost none on these records, because their gaps are blank and not zero.

**What the real flags look like** (`measure/flags.ts`, all neighbors). 1,196 low flags. 793 came from November to March, and 589 of those were gone within four weeks. From April to October there were 403, and 220 were gone within four weeks. 123 of all stayed for more than twelve weeks. We also drew 24 of them, picked at random. Most were a short, deep dip in winter that came back by itself. A few were long drops or a restless record. Snow would explain most of it, but no cause is on record. The product now says so when a drop began in winter. The method was not changed after this.

### Made-up faults found
Share found within 180 days, or two years for ageing. A flag that the untouched record raised on the same day does not count.

| Fault | All neighbors | Two at most | No neighbors | Year-ago 80 / 70 / 60% | Three days of zeros |
|---|---|---|---|---|---|
| Full stop | 100% | 100% | 100% | 100 / 100 / 100% | 100% |
| 10% of the array out | 22% | 27% | 23% | 78 / 34 / 11% | 0% |
| 20% of the array out | 89% | 89% | 78% | 99 / 75 / 29% | 0% |
| A third of the array out | 99% | 99% | 98% | 100 / 99 / 83% | 0% |
| Half of the array out | 99% | 100% | 99% | 100 / 100 / 100% | 0% |
| Capped 30% below a clear day | 72% | 76% | 77% | 83 / 48 / 15% | 0% |
| Capped 50% below a clear day | 96% | 97% | 96% | 98 / 94 / 81% | 0% |
| New shade, 20% of direct sun | 68% | 71% | 66% | 93 / 49 / 14% | 0% |
| New shade, 40% of direct sun | 98% | 98% | 96% | 99 / 96 / 79% | 0% |
| Dirt, 10% after four months | 15% | 18% | 15% | 64 / 24 / 8% | 0% |
| Dirt, 20% after four months | 70% | 71% | 61% | 93 / 56 / 19% | 0% |
| Loses 3% a year | 16% | 21% | 19% | 77 / 31 / 10% | 0% |
| Loses 8% a year | 56% | 61% | 51% | 96 / 65 / 26% | 0% |
| Comes and goes | 96% | 93% | 28% | 100 / 99 / 93% | 0% |
| Thirty days without data (a trap) | 100% as "no data" | 100% | 100% | 0% | 0% |

The rule at 80% finds more of the small faults, and raises 108 flags against our 19. The rule at 60% raises 14, a few less than ours, and misses about seven in ten losses of a fifth of the array.

**What we miss.** With all neighbors: 78% of the losses of 10% of the array, 85% of the light dirt, 32% of the light shade, 28% of the lighter caps and 84% of the slow ageing.

### Days, start, reason and loss
With all neighbors, for faults that were found. Reason, start and loss are read 60 days after that.

| Fault | Days until found | Start is off by | First guess right | First two hold it | Middle of the range is off by | True loss inside the range |
|---|---|---|---|---|---|---|
| Full stop | 7 | 0 days | 100% | 100% | 3% | 94% |
| 10% of the array out | 77 | 35 days | 43% | 74% | 87% | 72% |
| 20% of the array out | 28 | 0 days | 71% | 89% | 16% | 91% |
| A third of the array out | 28 | 0 days | 81% | 96% | 9% | 92% |
| Half of the array out | 14 | 0 days | 87% | 98% | 6% | 91% |
| Capped 30% below a clear day | 42 | 4 days | 56% | 56% | 17% | 93% |
| Capped 50% below a clear day | 28 | 0 days | 70% | 70% | 9% | 92% |
| New shade, 20% of direct sun | 77 | 24 days | 55% | 90% | 22% | 90% |
| New shade, 40% of direct sun | 49 | 9 days | 66% | 93% | 12% | 91% |
| Dirt, 10% after four months | 119 | 74 days | 21% | 41% | 123% | 65% |
| Dirt, 20% after four months | 119 | 34 days | 51% | 54% | 23% | 88% |
| Loses 3% a year | 469 | 341 days | 10% | 30% | 121% | 57% |
| Loses 8% a year | 546 | 399 days | 19% | 40% | 54% | 49% |
| Comes and goes | 21 | 0 days | 96% | 96% | 8% | 91% |

For tiny and slow faults the range is wrong too often: the drop is flagged late, and part of the loss came before the start we give.

**The held-back half did about as well as the tuning half**, within 7 points for every fault found with all neighbors.

## When many neighbors break at once (made-up towns and the tuning side only)
The weather of a roof is read from its neighbors, so neighbors that break together look like dull weather. `measure/around.ts` makes towns of 24 roofs with weather of their own. In each, some roofs lose 20, 33, 50 or 100% of their output within the same 60 days. There are 16 towns in each row, and the loss is read 30 days after the drop was found.

| Broken roofs of 24 | Faults found | True loss inside the range | Said "may be larger" when the range was wrong | Said it when the range was right |
|---|---|---|---|---|
| 3 | 48 | 100% | none was wrong | 0% |
| 6 | 87 | 100% | none was wrong | 0% |
| 9 | 122 | 97% | 100% | 38% |
| 12 | 127 | 72% | 100% | 52% |
| 16 | 108 | 34% | 96% | 30% |
| 20 | 148 | 45% | 99% | 83% |

Every range that missed was too small. So the product now counts the neighbors that are flagged, or are 20% or more below their own best days of earlier years. If these are more than a third of the neighbors, and at least two, the system page and the draft claim say that the loss may be larger than shown. This changes no flag and no figure.

The limit was chosen on these towns and on the 475 tuning systems. There the sentence would show on 16% of the looks at a roof that was flagged low: 14% from April to October and 21% from November to March. Nobody knows in how many of those the loss really was larger. The held-back systems were not read again.

## Compared by size (January 2, 2027, an addition)
The results above compare a roof with its own past. A roof that was weak from its first day, or broke in its first year, looked normal that way. `src/engine/size.ts` now also compares each roof with its entered size and with what its neighbors make for each kW, and each inverter with its usual share and its twins. `measure/size.ts` counts what that changes, on the same untouched records as above.

**How the limits were chosen.** On the tuning side only. But the held-back side is not fresh any more: it had been scored in the first version, and while this was built it was read twice. After the first reading we changed two things. The wait in the first year went from 60 to 120 days, chosen on the tuning side. And clearly weak neighbors are left out of the yardstick, because a made-up town with several weak roofs hid them from each other. So read these numbers as a careful repeat, not as a blind test.

### Flags on records we did not touch, before and now
New low-output flags for every 100 systems in a year. Nobody knows how many are false.

| Held-back systems | All neighbors | Two at most | No neighbors |
|---|---|---|---|
| Before, against its own past only | 19.2 | 22.3 | 19.0 |
| Now, with the comparison by size | 21.9 | 24.7 | 20.1 |
| New: "check once", a question and not a flag | 26.4 | 22.8 | 12.1 |
| Flagged by size at some time in the first year | 12% of systems | 11% | 7% |
| By size on the last day: flagged / asked | 5% / 16% | 4% / 14% | 1% / 8% |
| Never flagged low, before / now | 54 / 51% | 49 / 46% | 46 / 45% |

On the tuning side flags went from 20.8 to 23.0, from 24.1 to 28.2 and from 19.5 to 20.4.

The records in this dataset are a hard case for it: size, tilt and direction come from a public list that may be wrong, and a wrong size looks just like a weak roof. That is why the smaller gaps are asked once and not flagged.

### Roofs that were weak from the first day
Made-up. We took the held-back systems that make at least 90% of what their size says and cut their output from the first day. Roofs that already make less than that were left out, so a real list will have more doubtful cases than this.

| Output from the first day | All neighbors: flagged / asked | Two at most | No neighbors | Found before |
|---|---|---|---|---|
| 50% | 73 / 16% | 48 / 34% | 44 / 44% | 0% |
| 60% | 42 / 40% | 5 / 61% | 2 / 69% | 0% |
| 70% | 6 / 60% | 0 / 38% | 0 / 38% | 0% |
| 80% | 0 / 38% | 0 / 7% | 0 / 6% | 0% |
| Half since the eighth month, looked at after two years | 80% flagged | 59% | 50% | 2 to 3% |

Six months after the start, a roof at half was flagged in 84, 61 and 56%.

**What it still misses.** Without three neighbors, a roof that makes 60% from its first day is nearly always a question and not a flag. At 80% most are not even asked about. And a loss of about a quarter that began after the first year can settle and be read as the new normal: the comparison by size then asks, and does not flag.

## What was not measured
- **Real, labeled faults.** We found no public list. All faults above are made up.
- **The comparison of inverters or strings with each other.** The records had whole systems only. `tests/api/product.test.ts` and `tests/api/size.test.ts` show that it works on made-up exports, not how often it is right.
- **Real portal exports.** The records came from one dataset.
- **Whether visits pay for themselves**, and money. We measured kWh. Money is kWh times the figure you enter.
- Systems over 20 kW, batteries, trackers and export limits.

## Do it again
Fetch the daily files of the dataset yourself, then:
```
node measure/score.ts <folder> held out.json
node measure/results.ts held all.json two.json none.json src/app/results.json
```
`node measure/size.ts <folder> held` counts what the comparison by size adds.

`node measure/around.ts [folder]` makes the towns, and reads the tuning side if a folder is given. `VIEW=all`, `VIEW=two` or `VIEW=none` scores one of the three cases.
