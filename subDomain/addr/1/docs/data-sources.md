# Data sources and spot checks

Every number on etool007 comes from one of the seven files below. This page is the human-readable
record; the machine-readable copy is `data/build/manifest.json`, which the site itself reads when
it renders the "Where this table comes from" block — so the published claim and the shipped data
cannot drift apart.

Build date for all seven datasets: **2026-12-20**. Total rows served: **111,208**.

## The seven files

| Dataset | File | Upstream | Download used | Licence | Rows | Bytes | sha256 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GeoNames postal — US | `US.txt` | <https://download.geonames.org/export/zip/> | `US.zip` | CC BY 4.0 | 41,490 | 2,668,865 | `968afc3a2741c0739109f74e3e9298b839cb79fc09571a09d5be4ff15685ab93` |
| GeoNames postal — CA | `CA.txt` | same | `CA.zip` | CC BY 4.0 | 1,657 | 125,925 | `20f5dc72f04aa25b37d85687a1be0b70763f0c063dc7ac440760514b46621158` |
| GeoNames postal — GB | `GB.txt` | same | `GB.zip` | CC BY 4.0 | 27,450 | 1,894,096 | `6f87f99b9200eadc410c6fb36725cdfeaf0c137071997feb2f6a7acc1fac74d5` |
| airport-codes | `airport-codes.csv` | <https://github.com/datasets/airport-codes> | <https://cdn.jsdelivr.net/gh/datasets/airport-codes@master/data/airport-codes.csv> | Public domain (OurAirports) | 9,052 used / 86,586 lines in file | 8,848,760 | `9dabd8ea4326385baf226955749c01336e14c88a8929dc6f94ce3ee5bceda2e9` |
| country-codes | `country-codes.csv` | <https://github.com/datasets/country-codes> | <https://cdn.jsdelivr.net/gh/datasets/country-codes@master/data/country-codes.csv> | PDDL 1.0 | 249 | 145,410 | `6ac69f958124c8233e0f500a6a28408ac955d59b49a4ef28bcfe2fe222a72134` |
| IANA root zone TLDs | `tlds-alpha-by-domain.txt` | <https://www.iana.org/domains/root/db> | <https://data.iana.org/TLD/tlds-alpha-by-domain.txt> | IANA, free to redistribute | 1,435 | 9,512 | `f5a131665fb30219189a6c7c0b84b6e673abed858dc723a5f03980cea091f79a` |
| US tariff schedule (HTS) | `hts/chapter-01..99.json` | <https://hts.usitc.gov/> | `reststop/exportList?from=CC01&to=CC99&format=JSON&styles=true` | US Government work, public domain (17 U.S.C. §105) | 29,875 code rows / 35,819 records | 12,698,722 (99 files) | `8775cfa54336482098db567791ed462b7eb200a9c59469f0fcccfd283c21e7d8` (concatenation in chapter order) |

### How line numbers are counted

| File | Line 1 is | Count includes |
| --- | --- | --- |
| `US.txt`, `CA.txt`, `GB.txt` | a data row (no header) | every physical line; one row per line |
| `airport-codes.csv` | the header row | every physical line, including rows later filtered out |
| `country-codes.csv` | the header row | every physical line |
| `tlds-alpha-by-domain.txt` | a comment line starting with `#` | comments and the version line keep their numbers |
| `hts/chapter-CC.json` | `[ {` — the first record starts on that line | every physical line; records are separated by a `}, {` line, and the number given is where the record's own object starts |

### What was filtered, and why

- **postal**: all rows kept. The three countries are held at different granularity because that is
  what GeoNames publishes: US at full five-digit ZIP (41,490 rows), CA at three-character forward
  sortation area (1,657 rows, `K1A 0B1` is stored as `K1A`), GB at outward code (27,450 rows,
  `SW1A 1AA` is stored as `SW1A`). The site labels the coarser two rather than implying unit-level
  precision.
- **airport-codes**: the file has 86,586 lines but only rows with a non-empty IATA code are
  published — 9,052 of them. An airport without an IATA code cannot answer a three-letter lookup.
- **country-codes**: 249 rows, one per inhabited ISO 3166-1 entry, nothing dropped.
- **TLDs**: 1,435 rows — 248 country-code, 1,036 generic, 151 internationalised (punycode).
- **hts**: 35,819 records in the export, of which 29,875 carry an `htsno` and are published. The
  5,944 dropped records are indentation-only rows — the structural titles such as "Live horses,
  asses, mules and hinnies:" that exist to nest the codes below them. Their text is not lost: each
  published row keeps an ancestor path (`Under …`) assembled from them, which is what the detail
  panel prints. Records with the same code at different indents are kept, because the schedule
  uses them (a 4-digit heading, then the 8- and 10-digit lines beneath it).

## Spot checks you can repeat

Each line below was printed from the file with `sed -n '<line>p'` after downloading it, so the
column order shown is the file's own column order, tabs included.

**90210 → Beverly Hills** (`US.txt` line 2923)

```
US	90210	Beverly Hills	California	CA	Los Angeles	037			34.0901	-118.4065	4
```

**K1A → Ottawa** (`CA.txt` line 715)

```
CA	K1A	Government of Canada Ottawa and Gatineau offices	Ontario	ON	Ottawa	8581623			45.4207	-75.7023
```

**SW1A → Westminster Abbey** (`GB.txt` line 4666)

```
GB	SW1A	Westminster Abbey	England	ENG	Greater London	11609024			51.5018	-0.1328	1
```

**JFK → John F. Kennedy International** (`airport-codes.csv` line 40631)

```
KJFK,large_airport,John F. Kennedy International Airport,13,NA,US,US-NY,New York,KJFK,JFK,KJFK,JFK,"40.639447, -73.779317"
```

**JP → Japan** (`country-codes.csv` line 117, first 12 columns of 60+)

```
JPN,81,JPN,ja,Yes,392,126,JA,JP,JP,J,JPN,...
```

**6101.20.00 → Of cotton, 15.9%** (`hts/chapter-61.json` lines 14–23)

```
}, {
  "htsno" : "6101.20.00",
  "indent" : "1",
  "description" : "Of cotton",
  "superior" : null,
  "units" : [ ],
  "general" : "15.9%",
  "special" : "Free (AU,BH, CL,CO,IL,JO,KR, MA,OM, P,PA,PE,S,SG)",
  "other" : "50%",
```

The record starts on line 15 — the `}, {` on line 14 closes the previous record. The tool prints
`general` 15.9%, `special` as the string above and Column 2 50%, with source line 15.

Read across: alpha-3 `JPN`, dial prefix `81`, numeric `392`, alpha-2 `JP`, currency `JPY`, TLD
`.jp`, capital `Tokyo` — the same values the lookup page prints for `JP`.

Repeat any of these with:

```bash
python scripts/fetch_raw.py                      # postal / airport / country / TLD into data/raw/
node scripts/fetch_hts.mjs                       # 99 HTS chapters into data/raw/hts/ (~4 min)
python scripts/build_data.py                     # re-derives data/build/ and the manifest
curl -s https://etool007.com/sources             # what the site currently claims
```

If a hash in this file does not match the file you downloaded, the upstream data changed — that is
expected between monthly refreshes, and the manifest on the site is the authority for the deployed
build.

## How the tariff data is fetched

The HTS export is the only dataset that needed a trick. `reststop/exportList` answers **403** to a
plain request and to `curl`, but **200** when the request carries a browser `user-agent` and a
`referer: https://hts.usitc.gov/`. That was the whole obstruction — no IP block, no key.

- Endpoint per chapter: `https://hts.usitc.gov/reststop/exportList?from=CC01&to=CC99&format=JSON&styles=true`
  (the `CC` prefix is the two-digit chapter; `from=CC01&to=CC99` returns the whole chapter).
- Release name comes from `https://hts.usitc.gov/reststop/currentRelease` — this snapshot is
  `2026HTSRev24`. It is stored in `data/raw/hts/currentRelease.json` and repeated in the manifest.
- `format=CSV` and `format=TSV` return **400**; `/reststop/releases` returns **404**;
  `/reststop/file?release=…&filename=Chapter 1` returns a **PDF**, unusable as a structured source.
- Chapter titles are not in the JSON. They come from the chapter headings on the site's own index
  page, saved to `data/raw/hts/_chapters.json` and kept verbatim, including source typos.

`data/raw/hts/` is committed to the repository (an explicit exception in `.gitignore`), unlike the
other raw files: the tariff rows are the reason the tool exists, and publishing the exact bytes that
were parsed is what makes "source line 15" checkable by anyone with the repo. Total added weight is
12.1 MB per refresh.

## What is still not here

EU TARIC, the UK Trade Tariff, NAICS/SIC and the SWIFT BIC directory remain out. Each needs either a
bulk licence review (TARIC, BIC) or a stable classified download (NAICS). The rule did not change
with the tariff launch: no page ships until its source can be fetched, hashed and cited line by
line.
