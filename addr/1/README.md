# etool007

Reference lookups over public datasets — postal codes, ISO country codes, airport codes,
top-level domains and the US tariff schedule — where every result shows the line it came from in a
named, hashed source file, so any value can be checked against the original download.

Live site: <https://etool007.com>

## What is here

```
build.mjs                 static site generator (Node ESM, no dependencies)
src/
  layout.html             document shell with {{TOKENS}}
  style.css               design system, light and dark
  app.js                  shared browser helpers (fetch cache, debounce, ?q= sync)
  pages.mjs               page registry
  pages/tools.mjs         home + 5 tool pages (server-rendered rows)
  pages/trust.mjs         /sources, /about, /privacy
  tools/*.js              one progressive enhancer per tool
scripts/
  fetch_raw.py            downloads the postal / airport / country / TLD files into data/raw/
  fetch_hts.mjs           pulls the 99 HTS chapters from USITC into data/raw/hts/
  build_data.py           parses both into data/build/ + manifest.json
data/
  raw/                    downloaded originals (gitignored, except data/raw/hts/)
  raw/hts/                the USITC export, committed so "source line 15" can be checked
  build/                  shippable JSON + manifest.json (committed, auditable)
tests/
  check.mjs               content, indexability and data self-checks
  audit-duty.mjs          runs the tariff tool in headless Chrome and asserts the arithmetic
  serve.mjs               local preview with production-like trailing slashes
  shot.mjs                full-page screenshot at a given width
  audit-overflow.mjs      finds elements that overflow a narrow viewport
dist/                     generated output (gitignored)
docs/data-sources.md      the provenance record: URL, licence, sha256, row count, spot checks
```

## Indexed pages

Nine, deliberately:

| URL | Purpose |
| --- | --- |
| `/` | index, method, what is in build |
| `/tariff/duty-calculator` | US HTS, all 99 chapters, duty arithmetic |
| `/geo/postal-code-lookup` | US ZIP, Canadian FSA, UK outward code |
| `/ids/country-code-lookup` | ISO 3166-1 alpha-2 / alpha-3 / numeric |
| `/ids/airport-code-lookup` | IATA ↔ ICAO, 9,052 airports |
| `/ids/tld-directory` | all 1,435 IANA TLDs |
| `/sources` | dataset table + manual spot checks |
| `/about` | who, how, corrections |
| `/privacy` | what is and is not collected |

There is no one-page-per-code URL space. Individual records are read in an in-page detail panel
that carries the source line, which keeps the crawlable surface at nine pages instead of tens of
thousands of near-duplicate ones — the tariff schedule alone would be 29,875 pages at one per code.
`404.html` is the only `noindex` document.

## Build

```bash
python scripts/fetch_raw.py     # raw files -> data/raw/
node scripts/fetch_hts.mjs      # HTS chapters -> data/raw/hts/ (add --force to refetch)
python scripts/build_data.py    # data/raw/ -> data/build/ + manifest.json
node build.mjs                  # data/build/ -> dist/
node tests/check.mjs            # must print "all checks passed"
node tests/serve.mjs 8099       # preview at http://localhost:8099/
```

The tariff tool also has a browser-level regression, which needs a headless Chrome with
`--remote-debugging-port=9222` running first:

```bash
node tests/audit-duty.mjs http://localhost:8099
```

`npm run data`, `npm run build`, `npm test`, `npm run dev`, `npm run deploy` wrap the same steps.
`npm run deploy` builds, checks, then runs `wrangler deploy`.

## Provenance rules

1. A number only appears on the site if it can be traced to a named file, a licence, and a line.
2. `data/build/manifest.json` is the single source of truth for the "Where this table comes from"
   block on each page — the page reads the manifest, it is not hand-written.
3. Line numbers are physical lines of the original download, counting from 1, including headers
   and comments. The manifest `note` says per dataset whether line 1 is a header.
4. `lastmod` in `sitemap.xml` is the newest dataset build date, not the moment the HTML was
   regenerated, so a cosmetic edit does not claim the data changed.
5. Where the dataset is coarser than the code people type (Canadian FSAs, UK outward codes), the
   page says so in the title, the body and the live status line instead of implying unit-level
   precision it does not have.
6. The tariff calculator only computes what the printed rate supports: percentage and `Free` rates
   against a declared value, per-unit rates against a declared quantity, and nothing where the line
   refers to another subheading. Programme codes are reprinted, never mapped to countries.

## Verifying a row by hand

```bash
curl -O https://download.geonames.org/export/zip/US.zip && unzip -o US.zip
sha256sum US.txt        # 968afc3a2741c0739109f74e3e9298b839cb79fc09571a09d5be4ff15685ab93
sed -n '2923p' US.txt
# US  90210  Beverly Hills  California  CA  Los Angeles  037    34.0901  -118.4065  4
```

The same row is what `/geo/postal-code-lookup?q=90210` shows, with `source line 2923`.
For the tariff table, `data/raw/hts/chapter-61.json` line 15 is `6101.20.00` at 15.9%.
More examples are in `docs/data-sources.md`.

## Deploy

Cloudflare Workers static assets:

```bash
npx wrangler deploy
```

`wrangler.toml` serves `./dist` through the assets binding with `drop-trailing-slash` and a real
404 page. Custom-domain routing needs the `etool007.com` zone to live in the same Cloudflare
account (nameservers must point at Cloudflare). Until then the Worker is reachable on its
`*.workers.dev` address.

IndexNow: `.indexnow-key` holds the key, the build emits `dist/<key>.txt`, and after a deploy that
file answers at `https://etool007.com/<key>.txt` — that is what Bing checks before accepting a
submission.

## Licences

Site code: MIT. Data keeps its own licence, stated per dataset in `docs/data-sources.md`: GeoNames
postal data is CC BY 4.0, country codes are PDDL 1.0, airport data is public domain (OurAirports),
the IANA TLD list is free to redistribute with attribution, and the US tariff schedule is a US
Government work in the public domain.
