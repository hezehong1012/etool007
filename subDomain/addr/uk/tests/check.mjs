/* Regression tests (Node, no deps).
   Structure, metadata, hreflang, data integrity, plus a real line-level spot check:
   we stream the 1.4 GB ONSPD export once and confirm that the line numbers printed
   on the cards actually hold the postcode we claim. */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import readline from "node:readline";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { LANGS, INDEXABLE_VIEWS, langPath, SITE, COUNTRY_PATH } from "../src/i18n/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const DIST = path.join(ROOT, "dist");
const PREFIX = COUNTRY_PATH.replace(/^\//, "");
const DIST_UNIT = path.join(DIST, PREFIX);
const BUILD = path.join(ROOT, "data", "build");
const RAW_CSV = path.join(ROOT, "data", "raw", "ONSPD_AUG_2026_UK.csv");

let failures = 0;
let passes = 0;
function assert(cond, msg) {
  if (cond) passes++;
  else { failures++; console.error("FAIL:", msg); }
}
const readText = (p) => fs.readFileSync(p, "utf8");
const readJSON = (p) => JSON.parse(readText(p));
const exists = (p) => fs.existsSync(p);

/* 1. page structure */
const VIEWS = ["home", "sources", "privacy"];
const htmlByPath = {};
const indexablePaths = [];
for (const lang of LANGS) {
  for (const view of VIEWS) {
    const p = langPath(lang, view);
    if (INDEXABLE_VIEWS.includes(view)) indexablePaths.push(p);
    const file = path.join(DIST, p.replace(/^\//, ""), "index.html");
    assert(exists(file), "page exists " + p);
    const html = readText(file);
    htmlByPath[p] = html;
    assert(/<title>[^<]+<\/title>/.test(html), "title " + p);
    assert(/<meta name="description" content="[^"]+"/.test(html), "description " + p);
    const h1 = (html.match(/<h1[\s>]/g) || []).length;
    assert(h1 === 1, "exactly one h1 " + p + " (got " + h1 + ")");
    const langAttr = html.match(/<html lang="([^"]+)"/);
    assert(langAttr && langAttr[1] === lang.htmlLang, "html lang " + p + " -> " + (langAttr && langAttr[1]));
    const canon = html.match(/<link rel="canonical" href="([^"]+)"/);
    assert(canon && canon[1] === SITE + p, "self canonical " + p);
    const alts = [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)];
    assert(alts.length === LANGS.length + 1, "hreflang count " + p + " (got " + alts.length + ")");
    assert(alts.some((a) => a[1] === "en-GB"), "en-GB hreflang " + p);
    for (const a of alts) assert(a[2].startsWith(SITE + COUNTRY_PATH + "/"), "hreflang inside " + COUNTRY_PATH);
    if (view === "privacy") {
      assert(/<meta name="robots" content="noindex,follow"/.test(html), "privacy noindex " + p);
    } else {
      assert(!/noindex/i.test(html), "no noindex " + p);
    }
    assert(/<link rel="stylesheet" href="\/uk\/style\.css(?:\?v=[0-9a-f]+)?">/.test(html), "stylesheet /uk/ " + p);
    // 页脚的多国导航合法地带别国路径；先摘掉这一整块再做「无残留」检查
    const withoutNav = html.replace(/<div class="container footer-countries">[\s\S]*?<\/nav>\s*<\/div>/g, "");
    assert(!/\/us\//.test(withoutNav), "no leftover /us/ path " + p);
    assert(/<div class="container footer-countries">/.test(html), "footer countries nav present " + p);
    const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    if (ld) { let ok = true; try { JSON.parse(ld[1]); } catch { ok = false; } assert(ok, "jsonld parse " + p); }
  }
}

/* 2. data integrity */
for (const f of ["areas.json", "names.json", "streets.json", "manifest.json"]) {
  assert(exists(path.join(BUILD, f)), "build file " + f);
}
const areas = readJSON(path.join(BUILD, "areas.json"));
const names = readJSON(path.join(BUILD, "names.json"));
const streets = readJSON(path.join(BUILD, "streets.json"));
const manifest = readJSON(path.join(BUILD, "manifest.json"));

assert(areas.length > 100, "postcode areas listed (" + areas.length + ")");
assert(names.surnames.length > 80 && names.male.length > 60 && names.female.length > 60, "name lists populated");
assert(streets.types.length >= 10 && streets.names.length >= 40, "street lists populated");

let sum = 0;
const allRows = [];
for (const a of areas) {
  const chunk = readJSON(path.join(BUILD, "addr", a.c + ".json"));
  assert(chunk.n === chunk.rows.length, "area n matches rows " + a.c);
  assert(chunk.n === a.n, "index n matches chunk " + a.c);
  for (const row of chunk.rows) {
    assert(row.length === 5, "row shape " + a.c);
    assert(/^[A-Z]{1,2}[0-9][A-Z0-9]? [0-9][A-Z]{2}$/.test(row[0]), "postcode format " + row[0]);
    assert(row[0].startsWith(a.c), "postcode belongs to area " + row[0] + " / " + a.c);
    assert(typeof row[1] === "string" && row[1].length > 1, "town present " + row[0]);
    assert(!/\(|Unknown/.test(row[1]), "town cleaned " + row[1]);
    assert(row[4] > 1, "physical line number " + row[4]);
    allRows.push(row);
  }
  sum += chunk.n;
}
assert(sum === manifest[0].used_rows, "sum of chunks equals manifest used_rows (" + sum + ")");
assert(sum === allRows.length, "flatten keeps every row");

/* every postcode unique (no duplicate sampling) */
const pcs = new Set(allRows.map((r) => r[0]));
assert(pcs.size === allRows.length, "postcodes unique (" + pcs.size + "/" + allRows.length + ")");

/* 3. archive hash, when the zip is still around */
const ZIP = path.join(ROOT, "data", "raw", "onspd.zip");
if (exists(ZIP)) {
  const sha = crypto.createHash("sha256").update(fs.readFileSync(ZIP)).digest("hex");
  assert(sha === manifest[0].zip_sha256, "zip sha256 matches manifest");
} else {
  console.log("note: onspd.zip not present, skipping archive hash check");
}

/* 4. line-level spot check: one card row per area, confirmed against the CSV */
if (exists(RAW_CSV)) {
  const targets = new Map();
  for (const a of areas) {
    const chunk = readJSON(path.join(BUILD, "addr", a.c + ".json"));
    const row = chunk.rows[0];
    targets.set(row[4], row);
  }
  const maxLine = Math.max(...targets.keys());
  const found = new Set();
  const rl = readline.createInterface({ input: fs.createReadStream(RAW_CSV), crlfDelay: Infinity });
  let n = 0;
  for await (const line of rl) {
    n++;
    const row = targets.get(n);
    if (row) {
      found.add(n);
      const cols = line.split(",");
      assert(cols[2].replace(/"/g, "") === row[0], "line " + n + " postcode " + cols[2] + " vs " + row[0]);
    }
    if (n >= maxLine) break;
  }
  rl.close();
  assert(found.size === targets.size, "every sampled line found in CSV (" + found.size + "/" + targets.size + ")");
} else {
  console.log("note: ONSPD_AUG_2026_UK.csv not present, skipping line-level spot check");
}

/* 5. first-screen samples */
const homeHtml = htmlByPath[langPath(LANGS[0], "home")];
assert(/<div id="sample-region">/.test(homeHtml), "sample region present");
assert((homeHtml.match(/class="addr-card"/g) || []).length === 3, "three build-time sample cards");
assert((homeHtml.match(/ONSPD line \d+/g) || []).length >= 3, "sample cards carry source lines");
assert(/window\.__I18N__\s*=/.test(homeHtml), "runtime dict embedded");

/* 6. module syntax */
for (const f of ["gen-core.js", "card-view.js", "address-gen.js"]) {
  let ok = true;
  try { execFileSync("node", ["--check", path.join(DIST_UNIT, "tools", f)]); } catch { ok = false; }
  assert(ok, "syntax check " + f);
}

/* 7. sitemap */
const sitemap = readText(path.join(DIST_UNIT, "sitemap.xml"));
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
assert(locs.length === indexablePaths.length, "sitemap loc count " + locs.length);
for (const p of indexablePaths) assert(locs.includes(SITE + p), "sitemap lists " + p);
assert(!locs.some((l) => /\/privacy\/$/.test(l)), "sitemap has no privacy page");

/* 8. root-level files belong to the hub */
for (const f of ["robots.txt", "sitemap-index.xml"]) {
  assert(!exists(path.join(DIST, f)), "unit must not ship /" + f);
  assert(!exists(path.join(DIST_UNIT, f)), "unit must not ship /uk/" + f);
}
const rootFiles = fs.readdirSync(DIST);
assert(rootFiles.filter((n2) => /^[0-9a-f]{32}\.txt$/.test(n2)).length === 0, "IndexNow key belongs to hub");
assert(rootFiles.filter((n2) => /^google[0-9a-z]+\.html$/.test(n2)).length === 0, "GSC file belongs to hub");

console.log(`\n${failures === 0 ? "PASS" : "FAIL"} — ${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
