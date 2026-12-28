/* 回归测试（Node，无依赖）。
   结构、元信息、hreflang 簇、数据一致性，以及「按官方文件物理行号回查」的真实抽检。 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { LANGS, INDEXABLE_VIEWS, langPath, SITE, COUNTRY_PATH } from "../src/i18n/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const DIST = path.join(ROOT, "dist");
const PREFIX = COUNTRY_PATH.replace(/^\//, "");
const DIST_UNIT = path.join(DIST, PREFIX);
const BUILD = path.join(ROOT, "data", "build");
const RAW = path.join(ROOT, "data", "raw");
const RAW_PLACE = path.join(RAW, "tab20_zcta520_place20_natl.txt");
const RAW_COUNTY = path.join(RAW, "tab20_zcta520_county20_natl.txt");

let failures = 0;
let passes = 0;
function assert(cond, msg) {
  if (cond) { passes++; }
  else { failures++; console.error("FAIL:", msg); }
}

const readText = (p) => fs.readFileSync(p, "utf8");
const readJSON = (p) => JSON.parse(readText(p));
const exists = (p) => fs.existsSync(p);

/* 1. 页面结构 */
const VIEWS = ["home", "sources", "privacy"];
const htmlByPath = {};
const expectedPaths = [];
for (const lang of LANGS) {
  for (const view of VIEWS) {
    const p = langPath(lang, view);
    expectedPaths.push(p);
    const file = path.join(DIST, p.replace(/^\//, ""), "index.html");
    assert(exists(file), "page exists " + p);
    const html = readText(file);
    htmlByPath[p] = html;

    assert(/<title>[^<]+<\/title>/.test(html), "title " + p);
    assert(/<meta name="description" content="[^"]+"/.test(html), "description " + p);

    const h1 = (html.match(/<h1[\s>]/g) || []).length;
    assert(h1 === 1, "exactly one h1 " + p + " (got " + h1 + ")");

    const langAttr = html.match(/<html lang="([^"]+)"/);
    assert(langAttr && langAttr[1] === lang.htmlLang, "html lang " + p);

    const canon = html.match(/<link rel="canonical" href="([^"]+)"/);
    assert(canon && canon[1] === SITE + p, "self canonical " + p + " -> " + (canon && canon[1]));

    // hreflang 只能在同一个国家簇内：每条 alternate 都必须以 /us/ 开头
    const alts = [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)];
    assert(alts.length === LANGS.length + 1, "hreflang count " + p + " (got " + alts.length + ")");
    for (const a of alts) {
      assert(a[2].startsWith(SITE + COUNTRY_PATH + "/"), "hreflang stays inside /us/ " + p + " -> " + a[2]);
    }

    // privacy 必须 noindex，且不能出现在 sitemap 里；其他页不得 noindex
    if (view === "privacy") {
      assert(/<meta name="robots" content="noindex,follow"/.test(html), "privacy noindex " + p);
    } else {
      assert(!/noindex/i.test(html), "no noindex " + p);
    }

    const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    if (ld) {
      let ok = true;
      try { JSON.parse(ld[1]); } catch { ok = false; }
      assert(ok, "jsonld parse " + p);
    }
  }
}

/* 2. 数据文件 */
for (const f of ["states.json", "names.json", "streets.json", "manifest.json"]) {
  assert(exists(path.join(BUILD, f)), f + " exists");
}
assert(exists(path.join(DIST_UNIT, "data", "addr")), "addr chunks copied into /us/data");

const states = readJSON(path.join(BUILD, "states.json"));
const names = readJSON(path.join(BUILD, "names.json"));
const streets = readJSON(path.join(BUILD, "streets.json"));
const manifest = readJSON(path.join(BUILD, "manifest.json"));

assert(states.length === 52, "52 states/territories (got " + states.length + ")");
assert(names.surnames.length > 50 && names.male.length > 30 && names.female.length > 30,
  "name lists populated");
assert(streets.streets.length > 30 && streets.types.length >= 8, "street素材 populated");
assert(manifest.length === 3, "manifest has 3 entries");

/* 3. 分片与 states.json 一致 */
let sum = 0;
let badShape = 0;
for (const s of states) {
  const chunk = readJSON(path.join(BUILD, "addr", s.c + ".json"));
  assert(chunk.n === chunk.rows.length, "chunk n matches rows " + s.c);
  assert(chunk.n === s.n, "state n matches chunk " + s.c);
  sum += chunk.n;
  for (const r of chunk.rows) {
    if (r.length !== 6 || !/^\d{5}$/.test(r[0]) || !r[1] || !r[2] || !r[3]) badShape++;
  }
}
assert(badShape === 0, "all rows have 6 fields with non-empty zip/city/state/county (bad=" + badShape + ")");
assert(sum === states.reduce((a, s) => a + s.n, 0), "chunk sum equals states total");
assert(sum > 33000, "kept ZCTA count is plausible (" + sum + ")");

/* 4. 官方原始文件哈希与 manifest 一致 */
function sha256(p) {
  return crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex");
}
const placeEntry = manifest.find((m) => m.file.indexOf("place") >= 0);
const countyEntry = manifest.find((m) => m.file.indexOf("county") >= 0);
if (exists(RAW_PLACE)) {
  assert(sha256(RAW_PLACE) === placeEntry.sha256, "place rel sha256 matches manifest");
  assert(fs.statSync(RAW_PLACE).size === placeEntry.bytes, "place rel bytes match manifest");
}
if (exists(RAW_COUNTY)) {
  assert(sha256(RAW_COUNTY) === countyEntry.sha256, "county rel sha256 matches manifest");
  assert(fs.statSync(RAW_COUNTY).size === countyEntry.bytes, "county rel bytes match manifest");
}

/* 5. 按物理行号回查官方文件（每州首条 + 中间一条） */
if (exists(RAW_PLACE) && exists(RAW_COUNTY)) {
  const placeLines = readText(RAW_PLACE).replace(/^\ufeff/, "").split(/\r?\n/);
  const countyLines = readText(RAW_COUNTY).replace(/^\ufeff/, "").split(/\r?\n/);
  assert(placeLines[0].startsWith("OID_ZCTA5_20"), "place header is line 1");
  assert(countyLines[0].startsWith("OID_ZCTA5_20"), "county header is line 1");

  for (const s of states) {
    const chunk = readJSON(path.join(BUILD, "addr", s.c + ".json"));
    if (!chunk.rows.length) continue;
    const picks = [0, Math.floor(chunk.rows.length / 2)];
    for (const ri of picks) {
      const [zip, city, abbr, county, placeLine, countyLine] = chunk.rows[ri];

      const crow = (countyLines[countyLine - 1] || "").split("|");
      assert(crow[1] === zip, "county line " + countyLine + " has ZCTA " + zip);
      assert(crow[9].slice(0, 2) === s.c, "county line " + countyLine + " is in state " + s.c);
      assert(crow[9].length === 5, "county GEOID is 5 digits at line " + countyLine);
      assert(county.length > 0, "county name present for " + zip);
      assert(abbr === s.abbr, "row state abbr matches chunk " + s.c);

      if (placeLine > 0) {
        const prow = (placeLines[placeLine - 1] || "").split("|");
        assert(prow[1] === zip, "place line " + placeLine + " has ZCTA " + zip);
        assert(prow[9].slice(0, 2) === s.c, "place line " + placeLine + " is in state " + s.c);
        const rawName = prow[10] || "";
        assert(rawName.startsWith(city), "place line " + placeLine + " name starts with " + city + " (raw=" + rawName + ")");
      }
    }
  }
}

/* 6. 首页样片：初始 HTML 里必须有带行号的真实卡片 */
for (const lang of LANGS) {
  const homeHtml = htmlByPath[langPath(lang, "home")];
  const badges = homeHtml.match(/(?:ZCTA|County) file line \d+/g) || [];
  assert(badges.length >= 3, lang.code + " sample cards carry source lines (" + badges.length + ")");
  assert(/<div id="sample-region">/.test(homeHtml), lang.code + " sample region present");
  assert(/window\.__I18N__\s*=/.test(homeHtml), lang.code + " runtime dict embedded");
  assert(/\/us\/tools\/address-gen\.js/.test(homeHtml), lang.code + " generator script referenced");
  assert(/\/us\/style\.css/.test(homeHtml), lang.code + " stylesheet is prefix-absolute");
}

/* 7. 工具脚本语法 */
for (const f of ["gen-core.js", "card-view.js", "address-gen.js"]) {
  let ok = true;
  try { execFileSync("node", ["--check", path.join(DIST_UNIT, "tools", f)]); } catch { ok = false; }
  assert(ok, "syntax check " + f);
}

/* 8. 数据分片可由浏览器直接取到（data 目录已复制） */
assert(exists(path.join(DIST_UNIT, "data", "states.json")), "states.json copied");
assert(exists(path.join(DIST_UNIT, "data", "streets.json")), "streets.json copied");
assert(exists(path.join(DIST_UNIT, "data", "addr", "06.json")), "state chunk copied");

/* 9. sitemap：只列可索引页，且不外溢到别的国家 */
const sitemap = readText(path.join(DIST_UNIT, "sitemap.xml"));
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const indexable = expectedPaths.filter((p) => {
  const view = VIEWS[expectedPaths.indexOf(p) % VIEWS.length];
  return INDEXABLE_VIEWS.includes(view);
});
assert(locs.length === indexable.length, "sitemap loc count " + locs.length + " / " + indexable.length);
for (const loc of locs) {
  assert(loc.startsWith(SITE + COUNTRY_PATH + "/"), "sitemap loc inside /us/ " + loc);
  assert(!/\/privacy\/$/.test(loc), "sitemap has no privacy page " + loc);
}

/* 10. 本单元不得写根级文件（归 hub 所有） */
for (const f of ["robots.txt", "sitemap-index.xml"]) {
  assert(!exists(path.join(DIST, f)), "unit must not ship /" + f);
  assert(!exists(path.join(DIST_UNIT, f)), "unit must not ship /us/" + f);
}
const keyFiles = fs.existsSync(DIST) ? fs.readdirSync(DIST).filter((n) => /^[0-9a-f]{32}\.txt$/.test(n)) : [];
assert(keyFiles.length === 0, "IndexNow key file belongs to hub, not this unit");

console.log(`\n${failures === 0 ? "PASS" : "FAIL"} — ${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
