# etool007

Reference lookups over public datasets — postal codes, ISO country codes, airport codes and
top-level domains — where every result shows the line it came from in a named, hashed source
file, so any value can be checked against the original download.

Live site: <https://etool007.com>

## What is here

```
build.mjs                 static site generator (Node ESM, no dependencies)
src/
  layout.html             document shell with {{TOKENS}}
  style.css               design system, light and dark
  app.js                  shared browser helpers (fetch cache, debounce, ?q= sync)
  pages.mjs               page registry
  pages/tools.mjs         home + 4 tool pages (server-rendered rows)
  pages/trust.mjs         /sources, /about, /privacy
  tools/*.js              one progressive enhancer per tool
scripts/
  fetch_raw.py            downloads the raw files into data/raw/
  build_data.py           parses them into data/build/ + manifest.json
data/
  raw/                    downloaded originals (gitignored; re-fetchable)
  build/                  shippable JSON + manifest.json (committed, auditable)
tests/
  check.mjs               content, indexability and data self-checks
  serve.mjs               local preview with production-like trailing slashes
dist/                     generated output (gitignored)
docs/data-sources.md      the provenance record: URL, licence, sha256, row count, spot checks
```

## Indexed pages

Eight, deliberately:

| URL | Purpose |
| --- | --- |
| `/` | index, method, what is in build |
| `/geo/postal-code-lookup` | US ZIP, Canadian FSA, UK outward code |
| `/ids/country-code-lookup` | ISO 3166-1 alpha-2 / alpha-3 / numeric |
| `/ids/airport-code-lookup` | IATA ↔ ICAO, 9,052 airports |
| `/ids/tld-directory` | all 1,435 IANA TLDs |
| `/sources` | dataset table + manual spot checks |
| `/about` | who, how, corrections |
| `/privacy` | what is and is not collected |

There is no one-page-per-code URL space. Individual records are read in an in-page detail panel
that carries the source line, which keeps the crawlable surface at eight pages instead of tens of
thousands of near-duplicate ones. `404.html` is the only `noindex` document.

## Build

```bash
python scripts/fetch_raw.py     # raw files -> data/raw/
python scripts/build_data.py    # data/raw/ -> data/build/ + manifest.json
node build.mjs                  # data/build/ -> dist/
node tests/check.mjs            # must print "all checks passed"
node tests/serve.mjs 8099       # preview at http://localhost:8099/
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

## Verifying a row by hand

```bash
curl -O https://download.geonames.org/export/zip/US.zip && unzip -o US.zip
sha256sum US.txt        # 968afc3a2741c0739109f74e3e9298b839cb79fc09571a09d5be4ff15685ab93
sed -n '2923p' US.txt
# US  90210  Beverly Hills  California  CA  Los Angeles  037    34.0901  -118.4065  4
```

The same row is what `/geo/postal-code-lookup?q=90210` shows, with `source line 2923`.
More examples, including the airport and country tables, are in `docs/data-sources.md`.

## Deploy

Cloudflare Workers static assets:

```bash
npx wrangler deploy
```

`wrangler.toml` serves `./dist` through the assets binding with `auto-trailing-slash` and a real
404 page. Custom-domain routing needs the `etool007.com` zone to live in the same Cloudflare
account (nameservers must point at Cloudflare). Until then the Worker is reachable on its
`*.workers.dev` address.

IndexNow: `.indexnow-key` holds the key, the build emits `dist/<key>.txt`, and after a deploy that
file answers at `https://etool007.com/<key>.txt` — that is what Bing checks before accepting a
submission.

## Licences

Site code: MIT. Data keeps its own licence, stated per dataset in `docs/data-sources.md`: GeoNames
postal data is CC BY 4.0, country codes are PDDL 1.0, airport data is public domain (OurAirports),
the IANA TLD list is free to redistribute with attribution.
