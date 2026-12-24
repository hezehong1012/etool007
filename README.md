# etool007 — apex site

The site served at `etool007.com`. Two documents, one of which is meant to be found:

| URL | Source | Indexed |
| --- | --- | --- |
| `/` | `home/index.html` | no — `noindex, follow` navigation page |
| `/fee/ebay` | `fee/ebay/index.html` | yes — self-canonical, in `sitemap.xml` |
| anything else | generated `404.html` | no |

`/fee/ebay/` (with the slash) redirects to `/fee/ebay`; that clean form is the canonical one in the
HTML, in the breadcrumb JSON-LD and in the sitemap. The assets binding uses
`html_handling = "drop-trailing-slash"` to match.

## Build

```bash
node build.mjs          # home/ + fee/ebay/ -> dist/
node tests/check.mjs    # content, indexability and fee arithmetic — must print "all checks passed"
node tests/serve.mjs 8099
```

Browser regression (needs a headless Chrome on port 9222, then the preview server):

```bash
chrome --headless=new --remote-debugging-port=9222 --user-data-dir=/tmp/chrome-cdp &
node tests/serve.mjs 8099 &
node tests/audit-ebay.mjs http://localhost:8099
```

## Where the fee numbers live

`fee/ebay/fees.js` is the only place a rate is written down. It holds the category schedules, the
per-order fee, and `CHECKED`, the date the numbers were last compared with eBay's published page.
`build.mjs` renders the rate table, the worked examples and the opening result card from it, and
`app.js` renders the same rows in the browser, so the static HTML and the interactive page cannot
disagree.

To update rates: change the schedules in `fees.js`, set `CHECKED` to the day you checked, run
`node tests/check.mjs`. The sitemap `lastmod` follows `CHECKED`, so a cosmetic edit does not claim
the rates changed. Anything the page does not model (eBay Motors vehicles, insertion and upgrade
fees, international and below-standard adjustments) is left to the "Other fees" field and listed
under "not copied" in the provenance block — it is not guessed at.

## Deploy

Cloudflare Workers static assets:

```bash
npm run deploy          # build + check + wrangler deploy
```

Two things to know before the first deploy:

1. `wrangler.toml` routes `etool007.com`. If another Worker (the older `etool007` under
   `subDomain/addr/1`) still binds that hostname, the deploy fails on a duplicate route — release
   that custom domain first.
2. The zone is on Cloudflare, so switch on **Always Use HTTPS** and a redirect rule for `www` if you
   want them; the Worker only answers on the hostnames listed in `routes`.

Add the `.indexnow-key` file at this directory's root if you want the build to emit the IndexNow
verification file into `dist/`.
