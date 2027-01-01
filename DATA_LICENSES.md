# Licenses of data and fonts

Read on January 1, 2027.

## In this product
| What | License | Source |
|---|---|---|
| Overpass | SIL Open Font License 1.1, `licenses/Overpass-OFL.txt` | https://github.com/RedHatOfficial/Overpass |
| The sample fleet, its owners, places, output and claims, the street on the home page, and every export in the tests | Made up by us | |

## Fetched by whoever runs the server, only if they want it
| What | License | Source |
|---|---|---|
| The middle of each ZIP code area. `npm run zips` writes it to the data folder, rounded to 0.01 degree | A work of the US government. We found no restriction on the page | US Census Bureau, 2026 Gazetteer, ZIP Code Tabulation Areas: https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.html |

It is not in this repository, and the product works without it. A ZIP Code Tabulation Area is the Census Bureau's drawing of a ZIP code. A few ZIP codes, such as those for post office boxes, have none. The product then asks for latitude and longitude.

## Used to test, not in this product
| What | License | Source |
|---|---|---|
| Photovoltaic Data Acquisition (PVDAQ) Public Datasets | **Two pages name two licenses.** [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) on data.gov, [CC BY 3.0 US](https://creativecommons.org/licenses/by/3.0/us/) on the AWS registry. Both allow this use with credit | https://doi.org/10.25984/1846021 |

Credit: Deline, C., Perry, K., Deceglie, M., Muller, M., Sekulic, W., and Jordan, D. (2021). Photovoltaic Data Acquisition (PVDAQ) Public Datasets. Open Energy Data Initiative (OEDI), National Renewable Energy Laboratory. https://doi.org/10.25984/1846021

The two pages: https://catalog.data.gov/dataset/photovoltaic-data-acquisition-pvdaq-public-datasets and https://registry.opendata.aws/oedi-data-lake/

**What we changed for the test.** We used only home-sized systems of 20 kW or less with three years or more. We added their readings up to days. We left out days that could not be real, and in copies of the records we lowered the output to act out faults. The authors have not looked at this work and do not endorse it.

The records, the systems' numbers, their places and their pictures are not in this repository. Only sums over hundreds of systems are.

## Names
Inverter makers named on the site are trademarks of their owners. SolarSag is not connected to any of them.
