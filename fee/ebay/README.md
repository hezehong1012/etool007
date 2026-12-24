# fee/ebay — the whole eBay fee calculator, in one directory

Everything this page needs is here: markup, styles, the rate model, the browser layer, the build,
the tests and the deploy config. Nothing outside this folder is imported, and the build writes its
output inside this folder too (`dist/`, git-ignored).

| URL | Built from | Indexed |
| --- | --- | --- |
| `https://etool007.com/fee/ebay` | `dist/fee/ebay/index.html` (from `index.html`) | yes — self-canonical, in `sitemap.xml` |
| `https://etool007.com/fee/ebay/sitemap.xml` | `dist/fee/ebay/sitemap.xml` | — |
| anything else under `/fee/ebay/` | `dist/404.html` | no |

The worker's route is `etool007.com/fee/ebay*`, so this unit owns that path and nothing else. `/`
belongs to whichever deploy serves the navigation page (`home/`), which keeps the two independently
deployable. `/fee/ebay/` with the slash redirects to `/fee/ebay` via
`html_handling = "drop-trailing-slash"`, and that slashless form is the canonical written in the
HTML, the breadcrumb JSON-LD and the sitemap.

## Files

| File | Role |
| --- | --- |
| `index.html` | page template, with `{{TOKEN}}` slots the build fills |
| `style.css` | site design system |
| `tool.css` | calculator components (result card, rate table, examples) |
| `fees.js` | **the only place a rate is written down** — schedules, per-order fee, `CHECKED` |
| `app.js` | form → result card, imports `fees.js` |
| `build.mjs` | template + `fees.js` → `dist/`; also sitemap, 404, `_headers` |
| `tests/check.mjs` | content, indexability and arithmetic self-check |
| `tests/audit-ebay.mjs` | headless-browser regression over CDP |
| `tests/serve.mjs` | local preview with the same trailing-slash behaviour as the assets binding |
| `wrangler.toml`, `package.json` | deploy target for this directory alone |

## Build and test

```bash
cd fee/ebay
node build.mjs          # -> dist/fee/ebay/{index.html,*.css,*.js,sitemap.xml}
node tests/check.mjs    # must print "all checks passed"
node tests/serve.mjs 8099
```

Browser regression (headless Chrome on 9222, then the preview server):

```bash
chrome --headless=new --remote-debugging-port=9222 --user-data-dir=/tmp/chrome-cdp &
node tests/serve.mjs 8099 &
node tests/audit-ebay.mjs http://localhost:8099
```

## Changing rates

Change the schedules in `fees.js`, set `CHECKED` to the day you compared them with
[eBay's fee page](https://www.ebay.com/sellercenter/selling/start-selling-on-ebay/seller-fees), then
`node build.mjs && node tests/check.mjs`. The rate table, the four worked examples and the opening
result card are all regenerated from that file, and `app.js` renders its rows through the same
functions, so the static page and the interactive one cannot drift apart. The sitemap `lastmod`
follows `CHECKED`, so a cosmetic edit never claims the rates changed.

Anything the model does not cover (eBay Motors vehicles, insertion and upgrade fees, international
and below-standard adjustments) is left to the "Other fees" field and named under "not copied" in
the provenance block rather than guessed at.

## Deploy

```bash
npm run deploy          # build + check + wrangler deploy
```

Three notes:

1. The route is `etool007.com/fee/ebay*`. If the older `etool007` worker under `subDomain/addr/1`
   still holds `etool007.com/*`, it swallows this path — narrow that route or release the hostname
   before deploying.
2. **The zone needs a proxied DNS record on the apex before the route can receive anything.** A
   Workers route only matches traffic that Cloudflare already terminates; a hostname with no A/AAAA
   at all returns NODATA, so the route never fires and `https://etool007.com/...` fails the TLS
   handshake. One proxied placeholder on the apex (e.g. `A 192.0.2.1`, proxied) is enough and is
   shared by every worker that attaches a path route to this host.
3. `robots.txt` and a root-level sitemap are **not** served from here, because this worker has no
   route at the zone root. Submit `https://etool007.com/fee/ebay/sitemap.xml` directly in Bing Webmaster
   Tools and Search Console; the page needs no `robots.txt` entry to be crawled.
4. Drop an `.indexnow-key` file in this directory and the build also emits its verification file into
   `dist/fee/ebay/` for IndexNow.

`worker.mjs` exists for one reason: the assets layer answers `/fee/ebay/` with a **307**, and a
temporary redirect is the wrong signal for a URL that never changes. The worker intercepts only the
trailing-slash form (`run_worker_first = ["/fee/ebay/*"]`), returns a 301, and hands everything else
to `env.ASSETS`.

## Indexing

The key in `.indexnow-key` (`81c11ea41e1116ded008b58e7d51c381`) is already wired: `node build.mjs`
copies it to `dist/fee/ebay/81c11ea41e1116ded008b58e7d51c381.txt`, and `tests/check.mjs` fails if the
published copy drifts from the source. Because this worker has no route at the host root, the key
file is **not** at `/_indexnow-key.txt`; pass `keyLocation` explicitly when submitting:

```bash
python indexnow_submit.py \
  --key 81c11ea41e1116ded008b58e7d51c381 \
  --key-location https://etool007.com/fee/ebay/81c11ea41e1116ded008b58e7d51c381.txt \
  --url https://etool007.com/fee/ebay
```

Submit once, then wait. Repeated pushes of the same URL do not speed anything up, and once the page
is indexed the sitemap is enough for the next rate update (`lastmod` follows `CHECKED`).

Pre-index audit (`seo-google-index` skill, Googlebot smartphone UA, run against the local build):
`0 FAIL`, 1,484 words, 34.5% text/HTML ratio, single-hop 301 from `/fee/ebay/`, canonical
self-referencing. Two warnings are localhost artifacts (`http` scheme, canonical on another host);
the third, a 24.4% unique-word ratio, comes from the 18-row rate table repeating "the first $X at Y%"
and is expected for this page type.


## Rates are data, the engine calculates

`rates/` holds one file per market, `rates/us.js` today. A market file carries everything that can
differ between eBay sites: currency and number formatting, the per-order rule, the extra fee layers
(`regulatory`, `vatOnFees`), the good-standing discount, the international rule and the category
schedules. `fees.js` imports the market and does the arithmetic; `money()` prints in that market's
currency.

Adding a market is a data change plus its own page, not a change to the engine. Do **not** build a
country × category matrix — that is the scaled-content shape; one page per market, each with a block
of content the other markets do not have.

`node build.mjs` copies every `*.js` in `rates/` to `dist/fee/ebay/rates/`, because the browser
imports them; a missing copy breaks `app.js` silently (the page keeps its server-rendered numbers and
nothing reacts). `tests/check.mjs` asserts the files are there.

## Fee layers

`quote()` returns `layers`: `platform` (final value fee, per-order fee, international fee, ad fee),
`compliance` (a regulatory operating fee, charged on the sale), `tax` (VAT or GST charged on eBay's
own fees), `payment` (a processor percentage plus fixed charge for money taken outside eBay), and
`other` (the seller's free-text bucket). On eBay.com only `platform` and `other` are non-zero, so the
result card is unchanged; the other layers appear as their own rows when a market fills them in.

## Reverse solving

`priceForProfit(input, target)` and `priceForMargin(input, targetMargin)` solve the listing price back
from a target, the same bisection shape as `breakEvenItemPrice`. Margin is profit over what the buyer
pays, so a target near the ceiling of the fee structure has no answer and returns `null` — the page
says "not reachable at any price" rather than inventing a number.

## Ad slots

Three slots, all inside the reading flow and **below** the calculator:
`after-rates` (970×90 / 728×90 / 320×100), `after-examples` (336×280 / 300×250), `after-faq`
(970×250 / 728×90 / 320×100).

Empty slots are `display: none`, so nothing is held open and no gap shows; once a unit is inserted the
slot reserves the height it needs, so filling one cannot shift the answer. Rules: nothing above the
result card, nothing between the form and its numbers, at most three slots, and no ad markup that
pretends to be content. `tests/check.mjs` enforces the positions and the empty-collapse rule.
