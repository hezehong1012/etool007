# Data sources and spot checks

Every number on etool007 comes from one of the six files below. This page is the human-readable
record; the machine-readable copy is `data/build/manifest.json`, which the site itself reads when
it renders the "Where this table comes from" block — so the published claim and the shipped data
cannot drift apart.

Build date for all six datasets: **2026-12-20**. Total rows served: **81,333**.

## The six files

| Dataset | File | Upstream | Download used | Licence | Rows | Bytes | sha256 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GeoNames postal — US | `US.txt` | <https://download.geonames.org/export/zip/> | `US.zip` | CC BY 4.0 | 41,490 | 2,668,865 | `968afc3a2741c0739109f74e3e9298b839cb79fc09571a09d5be4ff15685ab93` |
| GeoNames postal — CA | `CA.txt` | same | `CA.zip` | CC BY 4.0 | 1,657 | 125,925 | `20f5dc72f04aa25b37d85687a1be0b70763f0c063dc7ac440760514b46621158` |
| GeoNames postal — GB | `GB.txt` | same | `GB.zip` | CC BY 4.0 | 27,450 | 1,894,096 | `6f87f99b9200eadc410c6fb36725cdfeaf0c137071997feb2f6a7acc1fac74d5` |
| airport-codes | `airport-codes.csv` | <https://github.com/datasets/airport-codes> | <https://cdn.jsdelivr.net/gh/datasets/airport-codes@master/data/airport-codes.csv> | Public domain (OurAirports) | 9,052 used / 86,586 lines in file | 8,848,760 | `9dabd8ea4326385baf226955749c01336e14c88a8929dc6f94ce3ee5bceda2e9` |
| country-codes | `country-codes.csv` | <https://github.com/datasets/country-codes> | <https://cdn.jsdelivr.net/gh/datasets/country-codes@master/data/country-codes.csv> | PDDL 1.0 | 249 | 145,410 | `6ac69f958124c8233e0f500a6a28408ac955d59b49a4ef28bcfe2fe222a72134` |
| IANA root zone TLDs | `tlds-alpha-by-domain.txt` | <https://www.iana.org/domains/root/db> | <https://data.iana.org/TLD/tlds-alpha-by-domain.txt> | IANA, free to redistribute | 1,435 | 9,512 | `f5a131665fb30219189a6c7c0b84b6e673abed858dc723a5f03980cea091f79a` |

### How line numbers are counted

| File | Line 1 is | Count includes |
| --- | --- | --- |
| `US.txt`, `CA.txt`, `GB.txt` | a data row (no header) | every physical line; one row per line |
| `airport-codes.csv` | the header row | every physical line, including rows later filtered out |
| `country-codes.csv` | the header row | every physical line |
| `tlds-alpha-by-domain.txt` | a comment line starting with `#` | comments and the version line keep their numbers |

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

Read across: alpha-3 `JPN`, dial prefix `81`, numeric `392`, alpha-2 `JP`, currency `JPY`, TLD
`.jp`, capital `Tokyo` — the same values the lookup page prints for `JP`.

Repeat any of these with:

```bash
python scripts/fetch_raw.py     # downloads into data/raw/
python scripts/build_data.py    # re-derives data/build/ and the manifest
curl -s https://etool007.com/sources   # what the site currently claims
```

If a hash in this file does not match the file you downloaded, the upstream data changed — that is
expected between monthly refreshes, and the manifest on the site is the authority for the deployed
build.

## Why the tariff datasets are not here

The HTS / HS tariff and duty calculator was planned as the flagship tool and is not live. USITC
publishes the HTS as bulk exports, but both the `reststop/exportList` and `reststop/file` endpoints
answered HTTP 403 from this build environment, with and without browser headers. Rather than ship a
lookup page backed by a truncated or stale copy, the tool is listed on the home page as "in build,
not yet live" until a source that can be fetched and hashed on a schedule is found. The same applies
to EU TARIC, UK Trade Tariff, NAICS/SIC and the SWIFT BIC directory: terms review first, page after.
