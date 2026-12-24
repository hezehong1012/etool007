/* Content, indexability and arithmetic checks.
   node tests/check.mjs   — must print "all checks passed" and exit 0.
*/
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import {
  CATEGORIES,
  CHECKED,
  quote,
  scheduleFee,
  perOrderFee,
  breakEvenItemPrice,
  priceForProfit,
  priceForMargin,
  salesToCoverSubscription,
  getCategory,
} from "../fees.js";
import { US } from "../rates/us.js";

const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const DIST = join(ROOT, "dist");
const URL_PATH = "fee/ebay";
const read = (p) => readFileSync(join(DIST, p), "utf8");

let checks = 0;
const ok = (name, fn) => {
  fn();
  checks++;
  console.log("  ok " + name);
};
const near = (a, b, eps = 1e-6) =>
  assert.ok(Math.abs(a - b) < eps, `expected ${b}, got ${a}`);

/* ---------- files exist ---------- */
ok("dist holds the page, its assets, the sitemap and the 404", () => {
  for (const p of [
    "fee/ebay/index.html",
    "fee/ebay/style.css",
    "fee/ebay/tool.css",
    "fee/ebay/fees.js",
    "fee/ebay/app.js",
    "fee/ebay/sitemap.xml",
    "_headers",
    "404.html",
  ]) {
    readFileSync(join(DIST, p));
  }
});

ok("the IndexNow key file, when present, is published and matches its source", () => {
  const keyPath = join(ROOT, ".indexnow-key");
  if (!existsSync(keyPath)) return;
  const key = readFileSync(keyPath, "utf8").trim();
  assert.match(key, /^[0-9a-f]{32}$/, `key looks wrong: ${key}`);
  assert.equal(read(`fee/ebay/${key}.txt`), key);
});

const tool = read("fee/ebay/index.html");
const sitemap = read("fee/ebay/sitemap.xml");

/* ---------- redirect shape, straight from the worker ---------- */
const worker = (await import("../worker.mjs")).default;
const passthrough = () => new Response("asset", { status: 200 });
const slashRes = await worker.fetch(new Request("https://etool007.com/fee/ebay/?from=ad"), {
  ASSETS: { fetch: passthrough },
});
const cleanRes = await worker.fetch(new Request("https://etool007.com/fee/ebay"), {
  ASSETS: { fetch: passthrough },
});
const cleanText = await cleanRes.text();

ok("a trailing slash answers 301, not the assets layer's 307", () => {
  assert.equal(slashRes.status, 301);
  assert.equal(slashRes.headers.get("location"), "https://etool007.com/fee/ebay?from=ad");
});

ok("the slashless URL and every asset request go straight to the assets", () => {
  assert.equal(cleanRes.status, 200);
  assert.equal(cleanText, "asset");
});

/* ---------- one h1 per page ---------- */
const htmlFiles = [];
(function walk(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (f.endsWith(".html")) htmlFiles.push(p);
  }
})(DIST);

ok("every HTML file has exactly one h1", () => {
  for (const f of htmlFiles) {
    const src = readFileSync(f, "utf8");
    const n = (src.match(/<h1[\s>]/g) || []).length;
    assert.equal(n, 1, `${f.replace(DIST, "")} has ${n} h1 tags`);
  }
});

/* ---------- indexability ---------- */
ok("/fee/ebay is indexable and self-canonical", () => {
  assert.ok(tool.includes('<link rel="canonical" href="https://etool007.com/fee/ebay">'));
  assert.equal((tool.match(/rel="canonical"/g) || []).length, 1, "exactly one canonical");
  const robots = tool.match(/<meta name="robots" content="([^"]*)"/);
  assert.ok(!robots || !/noindex/i.test(robots[1]), "tool page must not be noindex");
  for (const bad of ["noarchive", "nocache", "nosnippet", "noimageindex"]) {
    assert.ok(!tool.includes(bad), `page must not carry ${bad}`);
  }
});

ok("the page does not depend on a blocking redirect or a trailing-slash duplicate", () => {
  assert.ok(!/<meta[^>]+http-equiv="refresh"/i.test(tool), "no meta refresh");
  assert.ok(tool.includes('href="https://etool007.com/fee/ebay"'), "canonical is the slashless URL");
});

ok("sitemap lists exactly this page, with the rates date as lastmod", () => {
  const locs = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  assert.deepEqual(locs, ["https://etool007.com/fee/ebay"]);
  assert.ok(sitemap.includes(`<lastmod>${CHECKED}</lastmod>`));
});

ok("no template tokens survive the build", () => {
  for (const f of htmlFiles) {
    assert.ok(!readFileSync(f, "utf8").includes("{{"), `${f} still has {{ }}`);
  }
});

ok("title and description are in search-result length and name the query", () => {
  const grab = (html) => ({
    title: (html.match(/<title>(.*?)<\/title>/s) || [])[1] || "",
    desc: (html.match(/<meta name="description" content="(.*?)"/s) || [])[1] || "",
  });
  const a = grab(tool);
  assert.match(a.title.toLowerCase(), /ebay fee calculator/);
  assert.ok(a.title.length <= 70, `title is ${a.title.length} chars`);
  assert.ok(a.desc.length >= 120 && a.desc.length <= 165, `description is ${a.desc.length} chars`);
});

ok("the fee table covers every category in the model", () => {
  const rows = (tool.match(/<tr><td>/g) || []).length;
  assert.equal(rows, CATEGORIES.length);
  for (const c of CATEGORIES) {
    assert.ok(tool.includes(c.label.replace(/&/g, "&amp;")), `missing row: ${c.label}`);
  }
});

ok("FAQ markup and FAQPage JSON-LD say the same thing", () => {
  const blocks = [...tool.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)];
  assert.equal(blocks.length, 1);
  const data = JSON.parse(blocks[0][1]);
  const faq = data.find((d) => d["@type"] === "FAQPage");
  assert.ok(faq && faq.mainEntity.length >= 4);
  for (const item of faq.mainEntity) {
    const escape = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    assert.ok(tool.includes(item.name.replace(/&/g, "&amp;")), `question not visible: ${item.name}`);
    const answer = item.acceptedAnswer.text;
    const visible = answer.replace(/"/g, "&quot;");
    assert.ok(tool.includes(visible) || tool.includes(answer), `answer not visible: ${answer.slice(0, 40)}…`);
    void escape;
  }
});

ok("breadcrumb JSON-LD points at the canonical URLs", () => {
  const data = JSON.parse(tool.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
  const crumbs = data.find((d) => d["@type"] === "BreadcrumbList").itemListElement;
  assert.deepEqual(
    crumbs.map((c) => c.item),
    ["https://etool007.com/", "https://etool007.com/fee/ebay"]
  );
});

ok("the page states the rates-checked date and links the source", () => {
  assert.ok(tool.includes(CHECKED));
  assert.ok(tool.includes("https://www.ebay.com/sellercenter/selling/start-selling-on-ebay/seller-fees"));
});

/* ---------- arithmetic, against the published schedule ---------- */
ok("most categories: 13.6% then 2.35% above $7,500", () => {
  const most = getCategory("most");
  near(scheduleFee(1200, most.noStore), 163.2);
  near(scheduleFee(7500, most.noStore), 1020);
  near(scheduleFee(12000, most.noStore), 1020 + 4500 * 0.0235);
});

ok("per-order fee is $0.30 at $10 or less, $0.40 above", () => {
  const most = getCategory("most");
  assert.equal(perOrderFee(10, most), 0.3);
  assert.equal(perOrderFee(10.01, most), 0.4);
  assert.equal(perOrderFee(1200, most), 0.4);
});

ok("sneakers over $150: 8% and no per-order fee", () => {
  const q = quote({ category: "sneakers", item: 180 });
  near(q.fvf, 14.4);
  assert.equal(q.perOrder, 0);
  near(q.proceeds, 165.6);
});

ok("jewelry steps: 15% at $5,000 or less, 9% above", () => {
  const jewelry = getCategory("jewelry");
  near(scheduleFee(5000, jewelry.noStore), 750);
  near(scheduleFee(6000, jewelry.noStore), 540);
  const q = quote({ category: "jewelry", item: 6000 });
  near(q.totalFees, 540.4);
});

ok("books: 15.3% up to $7,500", () => {
  near(quote({ category: "books", item: 100 }).fvf, 15.3);
});

ok("watches: 15% to $1,000, 6.5% to $7,500, 3% above", () => {
  const w = getCategory("watches");
  near(scheduleFee(1000, w.noStore), 150);
  near(scheduleFee(2000, w.noStore), 150 + 1000 * 0.065);
  near(scheduleFee(10000, w.noStore), 150 + 6500 * 0.065 + 2500 * 0.03);
});

ok("a Store subscription switches to the Store band", () => {
  near(quote({ category: "most", item: 1200, store: true }).fvf, 1200 * 0.127);
  near(quote({ category: "most", item: 3000, store: true }).fvf, 2500 * 0.127 + 500 * 0.0235);
  near(quote({ category: "electronics", item: 1000, store: true }).fvf, 93.5);
  near(quote({ category: "electronics", item: 1000, store: false }).fvf, 136);
});

ok("the Store toggle is ignored where eBay publishes one schedule", () => {
  const a = quote({ category: "sneakers", item: 400, store: false });
  const b = quote({ category: "sneakers", item: 400, store: true });
  near(a.totalFees, b.totalFees);
});

ok("Top Rated Plus takes 10% off the final value fee and nothing else", () => {
  const plain = quote({ item: 1200 });
  const top = quote({ item: 1200, topRated: true });
  near(top.fvf, plain.fvf * 0.9);
  near(top.perOrder, plain.perOrder);
  near(top.proceeds - plain.proceeds, plain.fvf * 0.1);
});

ok("the international fee is 1.65% of the fee base, on top of the final value fee", () => {
  const q = quote({ item: 1200, ship: 30, international: true });
  near(q.feeBase, 1230);
  near(q.fvf, 1230 * 0.136);
  near(q.intl, 1230 * 0.0165);
  near(q.totalFees, q.fvf + q.perOrder + q.intl);
  near(quote({ item: 1200 }).intl, 0);
});

ok("units band the fee per item but charge the per-order fee once", () => {
  const one = quote({ item: 3000 });
  const three = quote({ item: 3000, quantity: 3 });
  near(three.fvf, one.fvf * 3);
  near(three.perOrder, one.perOrder);
  near(three.feeBase, 9000);
  near(three.proceeds, 9000 - three.totalFees);
});

ok("the page explains why it says 13.6% where others say 13.25%", () => {
  assert.ok(tool.includes("13.25%"), "the trading-cards rate is never mentioned");
  assert.match(tool, /trading-cards rate/);
  assert.match(tool, /12\.7%/);
});

ok("fees are charged on tax, but the tax is not kept", () => {
  const q = quote({ item: 100, tax: 8 });
  near(q.feeBase, 108);
  near(q.fvf, 108 * 0.136);
  near(q.proceeds, 100 - (108 * 0.136 + 0.4));
});

ok("$1,200 sale nets $1,036.40 with no costs entered", () => {
  const q = quote({ item: 1200 });
  near(q.totalFees, 163.6);
  near(q.proceeds, 1036.4);
});

ok("net profit subtracts item cost and the seller's own shipping", () => {
  const q = quote({ item: 100, ship: 10, cost: 40, myShip: 8 });
  near(q.profit, 110 - (110 * 0.136 + 0.4) - 48);
});

ok("an ad rate is charged on the fee base", () => {
  const q = quote({ item: 100, adRate: 5 });
  near(q.ad, 5);
});

ok("on eBay.com every fee is a platform fee, so the layers add up to the total", () => {
  const q = quote({ item: 1200, ship: 20, other: 3 });
  near(q.layers.compliance, 0);
  near(q.layers.tax, 0);
  near(q.layers.payment, 0);
  near(q.layers.platform + q.layers.other, q.totalFees);
});

ok("a market with a regulatory fee and VAT on fees adds both layers, in that order", () => {
  const m = {
    ...US,
    regulatory: { rate: 0.0035, label: "Regulatory operating fee" },
    vatOnFees: 0.2,
  };
  const q = quote({ item: 1000 }, m);
  near(q.layers.compliance, 3.5);
  near(q.layers.tax, (q.layers.platform + q.layers.compliance) * 0.2);
  near(q.totalFees, q.layers.platform + q.layers.compliance + q.layers.tax + q.layers.other);
});

ok("a payment layer is charged on the sale, and only on a sale", () => {
  const m = { ...US };
  near(quote({ item: 500, payRate: 3.49, payFixed: 0.49 }, m).layers.payment, 500 * 0.0349 + 0.49);
  near(quote({ item: 0, payRate: 3.49, payFixed: 0.49 }, m).layers.payment, 0);
});

ok("a target profit solves back to that profit", () => {
  const input = { ship: 6.5, cost: 18, myShip: 5.2 };
  const p = priceForProfit(input, 40);
  near(quote({ ...input, item: p }).profit, 40, 0.01);
});

ok("a target margin solves back to that margin", () => {
  const input = { ship: 6.5, cost: 18, myShip: 5.2 };
  const p = priceForMargin(input, 25);
  near(quote({ ...input, item: p }).margin, 0.25, 1e-4);
});

ok("a margin the fee structure makes impossible is reported as no answer", () => {
  /* The top band is 2.35%, so margin can approach 97.65% but never 99%. */
  assert.equal(priceForMargin({ item: 0, cost: 0 }, 99), null);
  assert.ok(priceForMargin({ item: 0, cost: 0 }, 90) > 0);
});

ok("break-even price is the point where profit turns positive", () => {  const input = { category: "most", cost: 18, myShip: 5.2 };
  const p = breakEvenItemPrice(input);
  assert.ok(p > 0 && p < 100, `break-even came out at ${p}`);
  near(quote({ ...input, item: p }).profit, 0, 0.001);
  assert.ok(quote({ ...input, item: p - 0.5 }).profit < 0);
  assert.ok(quote({ ...input, item: p + 0.5 }).profit > 0);
});

ok("every category has a reachable break-even price", () => {
  for (const c of CATEGORIES) {
    const input = { category: c.id, cost: 25, myShip: 4 };
    const p = breakEvenItemPrice(input);
    assert.ok(p !== null && p > 25, `${c.label} break-even came out at ${p}`);
    near(quote({ ...input, item: p }).profit, 0, 0.001);
  }
});

ok("subscription cover is rounded up and undefined on a loss", () => {
  assert.equal(salesToCoverSubscription(21.95, 4.39), 5);
  assert.equal(salesToCoverSubscription(0, 4.39), 0);
  assert.equal(salesToCoverSubscription(21.95, -1), null);
});

ok("no sale means no fee", () => {
  near(scheduleFee(0, getCategory("most").noStore), 0);
  near(quote({}).totalFees, 0);
});

ok("every market file ships next to the engine", () => {
  for (const f of ["rates/builders.js", "rates/us.js"]) {
    assert.ok(existsSync(join(DIST, URL_PATH, f)), `${f} is not in dist`);
  }
});

ok("the ad slots sit below the calculator and stay out of its way", () => {
  const html = read(`${URL_PATH}/index.html`);
  const slots = [...html.matchAll(/class="ad-slot"[^>]*data-slot="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(slots, ["after-rates", "after-examples", "after-faq"]);
  assert.ok(html.indexOf('class="ad-slot"') > html.indexOf('id="quote-form"'), "a slot sits above the form");
  /* Empty slots are display:none, so the reserved heights must not apply to an empty block. */
  const css = read(`${URL_PATH}/tool.css`);
  assert.match(css, /\.ad-slot\s*\{\s*display:\s*none/);
  assert.match(css, /\.ad-slot:not\(:empty\)/);
});

ok("every element the script touches exists in the page", () => {
  const js = readFileSync(join(ROOT, "app.js"), "utf8");
  const ids = new Set([...js.matchAll(/\$\("([A-Za-z]+)"\)/g)].map((m) => m[1]));
  const fields = (js.match(/FIELDS = \[([^\]]+)\]/) || [])[1] || "";
  for (const name of fields.match(/"([A-Za-z]+)"/g) || []) ids.add(name.replace(/"/g, ""));
  for (const id of ids) assert.ok(tool.includes(`id="${id}"`), `app.js expects #${id}, page has none`);
});

ok("the category select lists every category once", () => {
  const options = (tool.match(/<option value="/g) || []).length;
  assert.equal(options, CATEGORIES.length);
});

ok("the form opens with the same defaults the build rendered", () => {
  const value = (id) => (tool.match(new RegExp(`id="${id}"[^>]*value="([^"]*)"`)) || [])[1];
  const q = quote({ item: Number(value("item")), ship: Number(value("ship")), cost: Number(value("cost")), myShip: Number(value("myShip")) });
  assert.ok(tool.includes(`>${q.profit < 0 ? "-" : ""}$${Math.abs(q.profit).toFixed(2)}<`), "bold net figure does not match the inputs");
});

console.log(`\nall checks passed — ${checks} groups, rates checked ${CHECKED}`);
