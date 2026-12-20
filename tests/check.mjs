/* 上线前静态检查：SEO 硬约束 + 数据自检。
   目标：0 failing。任何一条失败都不应部署。 */
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const DIST = join(ROOT, "dist");
const SITE = "https://etool007.com";

const fails = [];
const warns = [];
const notes = [];

function walk(dir, out = []) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const files = walk(DIST);
const htmlFiles = files.filter((f) => f.endsWith(".html"));
const pagePath = (f) => {
  const rel = f.slice(DIST.length).replace(/\\/g, "/");
  if (rel === "/index.html") return "/";
  return rel.replace(/\/index\.html$/, "");
};

function textOf(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const titles = new Map();
const descs = new Map();
const canonicals = new Map();
const indexable = [];

for (const f of htmlFiles) {
  const p = pagePath(f);
  const html = readFileSync(f, "utf8");
  const name = p === "/" ? "index.html" : p;
  const is404 = p === "/404.html";

  const title = (html.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || "";
  const desc = (html.match(/<meta name="description" content="([^"]*)"/i) || [])[1] || "";
  const canon = (html.match(/<link rel="canonical" href="([^"]*)"/i) || [])[1] || "";
  const robots = (html.match(/<meta name="robots" content="([^"]*)"/i) || [])[1] || "";
  const h1s = (html.match(/<h1[\s>]/gi) || []).length;

  if (is404) {
    if (!/noindex/.test(robots)) fails.push(`404.html must be noindex`);
    continue;
  }

  if (!title) fails.push(`${name}: missing <title>`);
  else {
    if (title.length > 68) warns.push(`${name}: title ${title.length} chars (>68)`);
    if (title.length < 20) fails.push(`${name}: title too short (${title.length})`);
    if (titles.has(title)) fails.push(`${name}: duplicate title with ${titles.get(title)}`);
    titles.set(title, name);
  }

  if (!desc) fails.push(`${name}: missing meta description`);
  else {
    if (desc.length < 70) warns.push(`${name}: description ${desc.length} chars (<70)`);
    if (desc.length > 175) warns.push(`${name}: description ${desc.length} chars (>175)`);
    if (descs.has(desc)) fails.push(`${name}: duplicate description with ${descs.get(desc)}`);
    descs.set(desc, name);
  }

  if (h1s !== 1) fails.push(`${name}: ${h1s} <h1> elements`);
  if (!/noindex/.test(robots) && canon !== SITE + p) fails.push(`${name}: canonical "${canon}" != "${SITE + p}"`);
  if (/noindex/.test(robots)) fails.push(`${name}: indexable page carries noindex`);
  if (/noarchive|nocache|nosnippet/i.test(robots)) fails.push(`${name}: robots meta contains nocache/noarchive/nosnippet`);
  if (canonicals.has(canon)) fails.push(`${name}: canonical duplicated with ${canonicals.get(canon)}`);
  canonicals.set(canon, name);

  const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  if (!ld.length) warns.push(`${name}: no JSON-LD`);
  for (const m of ld) {
    try { JSON.parse(m[1].replace(/\\u003c/g, "<")); }
    catch (e) { fails.push(`${name}: invalid JSON-LD (${e.message})`); }
  }

  const text = textOf(html);
  const words = text.split(/\s+/).filter(Boolean).length;
  if (words < 350) fails.push(`${name}: thin page, ${words} words of visible text`);
  else notes.push(`${name}: ${words} words`);

  if (!/<html lang="en"/.test(html)) fails.push(`${name}: missing lang attribute`);
  indexable.push(p);
}

/* 内部链接可解析 */
const internalTargets = new Set(htmlFiles.map(pagePath).concat(["/404.html"]));
for (const f of htmlFiles) {
  const p = pagePath(f);
  const html = readFileSync(f, "utf8");
  for (const m of html.matchAll(/href="(\/[^"#?]*)"/g)) {
    const href = m[1];
    if (href.startsWith("/data/") || href.startsWith("/js/") || href === "/style.css") {
      if (!existsSync(join(DIST, href))) fails.push(`${p}: broken asset link ${href}`);
      continue;
    }
    const target = href.replace(/\/$/, "") || "/";
    if (!internalTargets.has(target) && !internalTargets.has(target + "/index.html")) {
      fails.push(`${p}: broken internal link ${href}`);
    }
  }
}

/* sitemap 与实际可索引页面一致 */
const sitemap = readFileSync(join(DIST, "sitemap.xml"), "utf8");
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(SITE, "").replace(/\/$/, "") || "/");
const idxSet = new Set(indexable);
if (locs.length !== indexable.length) fails.push(`sitemap has ${locs.length} urls, ${indexable.length} pages`);
for (const l of locs) if (!idxSet.has(l)) fails.push(`sitemap lists ${l} which is not a page`);
for (const p of indexable) if (!locs.includes(p)) fails.push(`page ${p} missing from sitemap`);

/* robots */
const robots = readFileSync(join(DIST, "robots.txt"), "utf8");
if (!/Sitemap: https:\/\/etool007\.com\/sitemap\.xml/.test(robots)) fails.push("robots.txt missing sitemap line");
if (/Disallow:\s*\/\s*$/m.test(robots)) fails.push("robots.txt disallows everything");

/* 数据自检 */
function json(p) { return JSON.parse(readFileSync(join(DIST, p), "utf8")); }
try {
  const countries = json("data/countries.json");
  if (countries.length !== 249) fails.push(`countries.json has ${countries.length} rows (expected 249)`);
  const jp = countries.find((c) => c.a2 === "JP");
  if (!jp || jp.a3 !== "JPN" || jp.dial !== "81") fails.push("countries.json: JP row wrong");
  if (!countries.every((c) => c.l >= 2)) fails.push("countries.json: missing line numbers");

  const airports = json("data/airports.json");
  if (airports.length < 8000) fails.push(`airports.json has only ${airports.length} rows`);
  const jfk = airports.find((a) => a.iata === "JFK");
  if (!jfk || jfk.icao !== "KJFK") fails.push("airports.json: JFK row wrong");
  if (!airports.every((a) => a.l >= 2)) fails.push("airports.json: missing line numbers");

  const tlds = json("data/tlds.json");
  if (tlds.length < 1000) fails.push(`tlds.json has only ${tlds.length} rows`);
  if (!tlds.some((t) => t.t === "jp" && t.k === "cc")) fails.push("tlds.json: jp missing");

  const pidx = json("data/postal/index.json");
  for (const cc of ["US", "CA", "GB"]) if (!pidx[cc] || pidx[cc].count < 1000) fails.push(`postal/${cc}: too few rows`);
  const us9 = json("data/postal/US-9.json");
  const beverly = us9.find((r) => r[0] === "90210");
  if (!beverly || beverly[1] !== "Beverly Hills") fails.push("postal: 90210 does not resolve to Beverly Hills");
  if (!Array.isArray(beverly) || beverly[7] < 1) fails.push("postal: 90210 row missing source line");

  const manifest = json("data/manifest.json");
  if (manifest.length !== 7) fails.push(`manifest has ${manifest.length} datasets (expected 7)`);
  if (!manifest.every((m) => /^[0-9a-f]{64}$/.test(m.sha256))) fails.push("manifest: bad sha256");

  /* HTS：99 章、行号对得上、抽检行内容正确 */
  const hts = manifest.find((m) => String(m.file || "").startsWith("hts/"));
  if (!hts) fails.push("manifest: missing hts entry");
  else {
    if (hts.chapters !== 99) fails.push(`hts: ${hts.chapters} chapters (expected 99)`);
    if (!/2026HTSRev\d+/.test(hts.release || "")) fails.push(`hts: unexpected release "${hts.release}"`);
    if (hts.rows < 29000) fails.push(`hts: only ${hts.rows} code rows`);
  }
  const htsIndex = json("data/hts/index.json");
  if (htsIndex.length !== 99) fails.push(`hts/index.json: ${htsIndex.length} chapters`);
  const htsMeta = json("data/hts/_meta.json");
  const noLines = htsMeta.chapters.filter((c) => !c.lines_kept_physical);
  if (noLines.length) fails.push(`hts: ${noLines.length} chapters lost physical line numbers (${noLines.slice(0, 3).map((c) => c.chapter).join(", ")})`);

  const ch61 = json("data/hts/61.json");
  const cotton = ch61.lines.find((l) => l.h === "6101.20.00");
  if (!cotton) fails.push("hts: 6101.20.00 missing from chapter 61");
  else {
    if (cotton.l !== 15) fails.push(`hts: 6101.20.00 at line ${cotton.l} (expected 15)`);
    if (cotton.g !== "15.9%") fails.push(`hts: 6101.20.00 general rate "${cotton.g}"`);
    if (!/^Free \(/.test(cotton.s || "")) fails.push("hts: 6101.20.00 special rate not printed as expected");
  }
  /* 行号必须单调递增且不越界 */
  let prev = 0, badOrder = 0;
  for (const l of ch61.lines) {
    if (l.l == null) continue;
    if (l.l <= prev) badOrder++;
    prev = l.l;
  }
  if (badOrder) fails.push(`hts: chapter 61 has ${badOrder} out-of-order line numbers`);
  const ch99 = json("data/hts/99.json");
  if (!ch99.lines.some((l) => /applicable subheading/i.test(l.g + " " + l.s))) fails.push("hts: chapter 99 lost its 'applicable subheading' reference rates");
  const headings = json("data/hts/headings.json");
  if (headings.length < 900) fails.push(`hts/headings.json: only ${headings.length} headings`);
  if (!headings.every((h) => h.h.length === 4)) fails.push("hts/headings.json: non 4-digit code");
} catch (e) {
  fails.push(`data check crashed: ${e.message}`);
}

/* 输出 */
console.log(`pages: ${htmlFiles.length} html, ${indexable.length} indexable`);
for (const w of warns) console.log(`  WARN ${w}`);
for (const f of fails) console.log(`  FAIL ${f}`);
console.log(fails.length ? `\n${fails.length} failing checks` : `\nall checks passed (${warns.length} warnings)`);
process.exit(fails.length ? 1 : 0);
