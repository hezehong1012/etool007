/* eBay fee calculator — builder for this directory only.
   Source lives here; output goes to ./dist/fee/ebay/ so the deployed site maps
   https://etool007.com/fee/ebay -> dist/fee/ebay/index.html with no other code involved.

   Every rate printed on the page comes from fees.js, so the static HTML, the rate table and the
   browser layer cannot disagree. sitemap.xml lists this page only.
*/
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  rmSync,
  existsSync,
  copyFileSync,
  readdirSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import {
  CATEGORIES,
  CHECKED,
  market,
  quote,
  resultRows,
  breakEvenItemPrice,
  priceForProfit,
  priceForMargin,
  money,
  percent,
  describeSchedule,
} from "./fees.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const DIST = join(HERE, "dist");
const OUT = join(DIST, "fee", "ebay");
const URL_PATH = "/fee/ebay";
const SITE = "https://etool007.com";

const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/* Rates are data files shipped next to the engine: every market listed in ./rates is copied, so
   adding a market is a data change and the browser import graph keeps working. */
const RATE_FILES = readdirSync(join(HERE, "rates"))
  .filter((f) => f.endsWith(".js"))
  .sort()
  .map((f) => `rates/${f}`);

const ASSET_FILES = ["style.css", "tool.css", "fees.js", "app.js", ...RATE_FILES];
const ASSETV = createHash("sha1")
  .update(ASSET_FILES.map((f) => readFileSync(join(HERE, f))).join(""))
  .digest("hex")
  .slice(0, 8);

/* What the page shows before anyone types: a small, plausible sale. */
const DEFAULTS = {
  category: "most",
  item: 45,
  ship: 6.5,
  tax: 0,
  cost: 18,
  myShip: 5.2,
  adRate: 0,
  other: 0,
  store: false,
  monthly: 0,
  quantity: 1,
  topRated: false,
  international: false,
  targetProfit: 25,
  targetMargin: 20,
};

/* Examples are computed, never typed, so they cannot go stale against the schedule. */
const EXAMPLES = [
  { title: "$25 item, most categories", input: { category: "most", item: 25 } },
  { title: "$1,200 item, most categories", input: { category: "most", item: 1200 } },
  { title: "$180 sneakers over $150", input: { category: "sneakers", item: 180 } },
  { title: "$6,000 ring, most jewelry", input: { category: "jewelry", item: 6000 } },
];

const FAQS = [
  {
    q: "Is the final value fee charged on shipping and sales tax?",
    a: "Yes. eBay calculates it on the total amount of the sale, which includes the item price, the shipping the buyer pays, the sales tax collected and any other applicable fees. The tax itself is remitted to the authority, so it is not money you keep, but the fee charged on it comes out of your proceeds.",
  },
  {
    q: "What is eBay's per-order fee?",
    a: "$0.30 when the total amount of the sale is $10.00 or less, and $0.40 when it is more than $10.00. It is charged once per order, on top of the final value fee.",
  },
  {
    q: "Does an eBay Store subscription lower the final value fee?",
    a: "For the categories where eBay publishes a Store row, yes. Most categories drop from 13.6% on the first $7,500 to 12.7% on the first $2,500, with 2.35% on the portion above that. Whether it pays depends on your volume: enter your monthly subscription cost in the calculator to see how many sales it takes to cover it.",
  },
  {
    q: "How much does eBay charge on an international sale?",
    a: "If your registered address is in the US and the buyer's delivery address or registered address is outside the US, eBay adds a 1.65% international fee on the total amount of the sale, on top of the final value fee. Sales that go through eBay International Shipping are exempt from it.",
  },
  {
    q: "Are the fee bands charged per item or per order?",
    a: "The percentage bands are calculated per item, while the per-order fee is charged once per order. Enter the number of units in the order and the page bands the fee on each unit but charges the per-order fee once.",
  },
  {
    q: "Does Top Rated Plus lower the fee?",
    a: "Yes. Listings that qualify get a 10% discount on the final value fee. The discount applies to the fee, not to the sale, and the per-order fee is not discounted. This calculator applies it to the final value fee only, which is how eBay describes it.",
  },
  {
    q: "Is this an official eBay calculator?",
    a: `No. It is an independent calculator built from the fee schedule eBay publishes, copied on ${CHECKED} and linked on this page. eBay can change rates, category definitions and thresholds at any time, so check the official page before you price an item.`,
  },
  {
    q: "Why do some calculators show 13.25% where this one shows 13.6%?",
    a: `13.25% is the trading-cards rate on eBay's current table, and it was the general rate on earlier schedules. Applied to a standard category it understates the fee by about 0.35 points of the sale — $4.20 on a $1,200 sale. The "Most categories" row read here on ${CHECKED} is 13.6% without a Store and 12.7% with one.`,
  },
];

const token = (html, name, value) => html.split(`{{${name}}}`).join(value);

function resultRowsHtml(q) {
  return resultRows(q)
    .map((r) => {
      const why = r.why ? `<span class="why">${esc(r.why)}</span>` : "";
      return `            <div class="row${r.cls ? " " + r.cls : ""}"><span>${esc(r.label)}${why}</span><b>${esc(r.value)}</b></div>`;
    })
    .join("\n");
}

function categoryOptions(selected) {
  return CATEGORIES.map(
    (c) =>
      `              <option value="${c.id}"${c.id === selected ? " selected" : ""}>${esc(c.label)}</option>`
  ).join("\n");
}

function rateRows() {
  return CATEGORIES.map((c) => {
    const noStore = describeSchedule(c.noStore);
    const store = describeSchedule(c.store);
    const storeCell = store
      ? `<span class="sched">${esc(store)}</span>`
      : `<span class="none">one schedule published</span>`;
    return (
      `            <tr><td>${esc(c.label)}</td>` +
      `<td><span class="sched">${esc(noStore)}</span></td>` +
      `<td>${storeCell}</td></tr>`
    );
  }).join("\n");
}

function examplesHtml() {
  return EXAMPLES.map((ex) => {
    const q = quote(ex.input);
    const lines = [
      `final value fee ${percent(q.headline, 2)} → ${money(q.fvf)}`,
      q.perOrder > 0 ? `per-order fee → ${money(q.perOrder)}` : "per-order fee → not charged",
      `total fees → ${money(q.totalFees)}`,
    ];
    return (
      `      <div class="example"><h3>${esc(ex.title)}</h3>` +
      lines.map((l) => `<div class="line">${esc(l)}</div>`).join("") +
      `<div class="total">you keep ${esc(money(q.proceeds))}</div></div>`
    );
  }).join("\n");
}

function faqHtml() {
  return FAQS.map((f) => `    <h3>${esc(f.q)}</h3>\n    <p>${esc(f.a)}</p>`).join("\n");
}

function jsonld() {
  const data = [
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQS.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
        { "@type": "ListItem", position: 2, name: "eBay fee calculator", item: SITE + URL_PATH },
      ],
    },
  ];
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;
}

/* ---------- build ---------- */

if (existsSync(DIST)) rmSync(DIST, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const q = quote(DEFAULTS);
let tool = readFileSync(join(HERE, "index.html"), "utf8");
tool = token(tool, "ASSETV", ASSETV);
tool = token(tool, "CHECKED", CHECKED);
tool = token(tool, "CATEGORY_OPTIONS", categoryOptions(DEFAULTS.category));
tool = token(tool, "V_ITEM", DEFAULTS.item.toFixed(2));
tool = token(tool, "V_SHIP", DEFAULTS.ship.toFixed(2));
tool = token(tool, "V_TAX", DEFAULTS.tax.toFixed(2));
tool = token(tool, "V_COST", DEFAULTS.cost.toFixed(2));
tool = token(tool, "V_MY_SHIP", DEFAULTS.myShip.toFixed(2));
tool = token(tool, "V_AD", DEFAULTS.adRate.toFixed(1));
tool = token(tool, "V_OTHER", DEFAULTS.other.toFixed(2));
tool = token(tool, "V_QTY", String(DEFAULTS.quantity));
tool = token(tool, "NET", esc(money(q.profit)));
tool = token(tool, "NET_CLASS", q.profit < 0 ? " neg" : "");
tool = token(
  tool,
  "NET_SUB",
  esc(
    `${percent(q.margin, 1)} margin on the sale · fees take ${percent(q.effectiveRate, 2)} · ` +
      `you receive ${money(q.proceeds)}`
  )
);
tool = token(tool, "RESULT_ROWS", resultRowsHtml(q));
tool = token(tool, "BREAKEVEN", esc(money(breakEvenItemPrice(DEFAULTS) ?? 0)));
tool = token(tool, "V_TPROFIT", String(DEFAULTS.targetProfit));
tool = token(tool, "V_TMARGIN", String(DEFAULTS.targetMargin));
tool = token(
  tool,
  "TARGET_PROFIT_PRICE",
  esc(
    (() => {
      const p = priceForProfit(DEFAULTS, DEFAULTS.targetProfit);
      return p === null ? "not reachable" : money(p);
    })()
  )
);
tool = token(
  tool,
  "TARGET_MARGIN_PRICE",
  esc(
    (() => {
      const p = priceForMargin(DEFAULTS, DEFAULTS.targetMargin);
      return p === null ? "not reachable at any price" : money(p);
    })()
  )
);
tool = token(tool, "RATE_ROWS", rateRows());
tool = token(tool, "EXAMPLES", examplesHtml());
tool = token(tool, "FAQ_HTML", faqHtml());
tool = token(tool, "JSONLD", jsonld());
writeFileSync(join(OUT, "index.html"), tool);

for (const f of ASSET_FILES) {
  mkdirSync(dirname(join(OUT, f)), { recursive: true });
  copyFileSync(join(HERE, f), join(OUT, f));
}

/* 404 for anything under /fee/ebay/ that does not exist */
writeFileSync(
  join(DIST, "404.html"),
  `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Not found — etool007</title>
<meta name="robots" content="noindex"><link rel="stylesheet" href="${URL_PATH}/style.css"></head>
<body><main class="wrap section narrow"><p class="eyebrow">404</p><h1>That page is not here</h1>
<p class="lead">The calculator is at <a href="${URL_PATH}">${URL_PATH}</a>.</p></main></body></html>`
);

/* robots.txt — the host serves one indexable page, so the rules are deliberately plain.
   It ships at the tool path because that is the only prefix this worker route owns; the apex
   /robots.txt is redirected here by a zone rule, and Google follows that redirect. */
writeFileSync(
  join(OUT, "robots.txt"),
  `User-agent: *
Allow: /

Sitemap: ${SITE}${URL_PATH}/sitemap.xml
`
);

/* sitemap — one URL, lastmod is the day the rates were checked, not the build time */
writeFileSync(
  join(OUT, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${SITE}${URL_PATH}</loc><lastmod>${CHECKED}</lastmod><changefreq>monthly</changefreq><priority>1.0</priority></url>
</urlset>
`
);

writeFileSync(
  join(DIST, "_headers"),
  `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: DENY

${URL_PATH}/style.css
  Cache-Control: public, max-age=3600

${URL_PATH}/tool.css
  Cache-Control: public, max-age=3600

${URL_PATH}/*.js
  Cache-Control: public, max-age=3600

${URL_PATH}/rates/*.js
  Cache-Control: public, max-age=3600
`
);

/* IndexNow key file, if a key has been dropped next to this build */
if (existsSync(join(HERE, ".indexnow-key"))) {
  const key = readFileSync(join(HERE, ".indexnow-key"), "utf8").trim();
  if (key) writeFileSync(join(OUT, `${key}.txt`), key);
}

console.log(`build ok — asset v${ASSETV}, rates checked ${CHECKED}`);
console.log(`  page      ${URL_PATH}  ← dist/fee/ebay/index.html`);
console.log(`  sitemap   ${URL_PATH}/sitemap.xml`);
console.log(`  example   ${EXAMPLES[1].title} → fees ${money(quote(EXAMPLES[1].input).totalFees)}`);
