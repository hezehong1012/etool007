/* 回归测试（Node，无依赖）。
   结构、元信息、hreflang，以及「用官方 CSV 的物理行号抽检」——真的回去读源文件比对。 */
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
const RAW = path.join(ROOT, "data", "raw", "laposte-hexasmal.csv");

let failures = 0;
let passes = 0;
function assert(cond, msg) {
  if (cond) { passes++; }
  else { failures++; console.error("FAIL:", msg); }
}
const readText = (p) => fs.readFileSync(p, "utf8");
const readJSON = (p) => JSON.parse(readText(p));
const exists = (p) => fs.existsSync(p);

/* 1. 页面结构与元信息 */
const VIEWS = ["home", "sources", "privacy"];
const htmlByPath = {};
const expectedPaths = [];
const indexablePaths = [];
for (const lang of LANGS) {
  for (const view of VIEWS) {
    const p = langPath(lang, view);
    expectedPaths.push(p);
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
    assert(langAttr && langAttr[1] === lang.htmlLang, "html lang " + p);
    const canon = html.match(/<link rel="canonical" href="([^"]+)"/);
    assert(canon && canon[1] === SITE + p, "self canonical " + p + " -> " + (canon && canon[1]));
    const alts = [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)];
    assert(alts.length === LANGS.length + 1, "hreflang count " + p + " (got " + alts.length + ")");
    for (const a of alts) {
      assert(a[2].startsWith(SITE + COUNTRY_PATH + "/"), "hreflang stays inside " + COUNTRY_PATH + " " + a[2]);
    }
    assert(alts.some((a) => a[1] === "fr"), "fr hreflang " + p);
    assert(alts.some((a) => a[1] === "x-default"), "x-default " + p);
    if (view === "privacy") {
      assert(/<meta name="robots" content="noindex,follow"/.test(html), "privacy noindex " + p);
    } else {
      assert(!/noindex/i.test(html), "no noindex " + p);
    }
    assert(/<link rel="stylesheet" href="\/fr\/style\.css(?:\?v=[0-9a-f]+)?">/.test(html), "stylesheet /fr/ " + p);
    const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    if (ld) { let ok = true; try { JSON.parse(ld[1]); } catch { ok = false; } assert(ok, "jsonld parse " + p); }
  }
}

/* 2. 数据完整性 */
for (const f of ["departements.json", "names.json", "streets.json", "manifest.json"]) {
  assert(exists(path.join(BUILD, f)), "build file " + f);
}
const depts = readJSON(path.join(BUILD, "departements.json"));
const names = readJSON(path.join(BUILD, "names.json"));
const streets = readJSON(path.join(BUILD, "streets.json"));
const manifest = readJSON(path.join(BUILD, "manifest.json"));

assert(depts.length === 101, "101 departements (got " + depts.length + ")");
assert(names.surnames.length > 80 && names.male.length > 60 && names.female.length > 60, "name lists populated");
assert(streets.types.length >= 10 && streets.names.length >= 40, "street lists populated");
assert(manifest.length === 1, "single source file");

let sum = 0;
for (const d of depts) {
  const chunk = readJSON(path.join(BUILD, "addr", d.c + ".json"));
  assert(chunk.n === chunk.rows.length, "chunk n matches rows " + d.c);
  assert(chunk.n === d.n, "dept n matches chunk " + d.c);
  for (const row of chunk.rows) {
    assert(row.length === 4, "row shape " + d.c);
    assert(/^\d{5}$/.test(row[0]), "postal code 5 digits " + row[0]);
    // 科西嘉的邮编是 20xxx，所以用 INSEE 前两位核对省份，而不是用邮编前两位
    const inseeDept = row[2].startsWith("97") || row[2].startsWith("98") ? row[2].slice(0, 3) : row[2].slice(0, 2);
    assert(inseeDept === d.c, "insee belongs to dept " + row[2] + " / " + d.c);
    assert(row[3] > 1, "line number is physical (>1) " + row[3]);
  }
  sum += chunk.n;
}
assert(sum === manifest[0].used_rows, "sum of chunks equals manifest used_rows (" + sum + ")");

/* 3. 源文件哈希与行数 */
const rawBuf = fs.readFileSync(RAW);
const hash = crypto.createHash("sha256").update(rawBuf).digest("hex");
assert(hash === manifest[0].sha256, "raw sha256 matches manifest");

const rawText = rawBuf.toString("latin1");
const lines = rawText.split(/\r?\n/);
if (lines[lines.length - 1] === "") lines.pop();
assert(lines.length === manifest[0].rows, "line count matches manifest (" + lines.length + ")");

/* 4. 用行号抽检：每个省取第 1 行与中间一行，回原始 CSV 比对 */
for (const d of depts) {
  const chunk = readJSON(path.join(BUILD, "addr", d.c + ".json"));
  const picks = [0, Math.floor(chunk.rows.length / 2)];
  for (const i of picks) {
    const [cp, city, insee, line] = chunk.rows[i];
    const raw = lines[line - 1];
    assert(!!raw, "raw line exists " + d.c + ":" + line);
    if (!raw) continue;
    const f = raw.split(";");
    assert(f[2] === cp, "postal code matches at line " + line + " (" + f[2] + " vs " + cp + ")");
    assert(f[0] === insee, "insee matches at line " + line + " (" + f[0] + " vs " + insee + ")");
    assert(/^\d{5}$/.test(f[2]), "raw field 3 is a postal code at line " + line);
    assert(f[1] && city.length > 0, "raw name non-empty at line " + line);
  }
}

/* 5. 首屏样片：必须有 3 张卡，且每张带出处行号 */
const homeHtml = htmlByPath[langPath(LANGS[0], "home")];
assert(/<div id="sample-region">/.test(homeHtml), "sample region present");
assert((homeHtml.match(/class="addr-card"/g) || []).length === 3, "three build-time sample cards");
assert((homeHtml.match(/ligne \d+ du fichier La Poste/g) || []).length >= 3, "sample cards carry source lines");
assert(/window\.__I18N__\s*=/.test(homeHtml), "runtime dict embedded");
assert(/\/fr\/tools\/address-gen\.js/.test(homeHtml), "generator script under /fr/");

/* 6. 模块语法 */
for (const f of ["gen-core.js", "card-view.js", "address-gen.js"]) {
  let ok = true;
  try { execFileSync("node", ["--check", path.join(DIST_UNIT, "tools", f)]); } catch { ok = false; }
  assert(ok, "syntax check " + f);
}

/* 7. sitemap：只列可索引页 */
const sitemap = readText(path.join(DIST_UNIT, "sitemap.xml"));
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
assert(locs.length === indexablePaths.length, "sitemap loc count " + locs.length);
for (const p of indexablePaths) assert(locs.includes(SITE + p), "sitemap lists " + p);
assert(!locs.some((l) => /\/privacy\/$/.test(l)), "sitemap has no privacy page");

/* 8. 根级文件属于 hub，本单元不得输出 */
for (const f of ["robots.txt", "sitemap-index.xml"]) {
  assert(!exists(path.join(DIST, f)), "unit must not ship /" + f);
  assert(!exists(path.join(DIST_UNIT, f)), "unit must not ship /fr/" + f);
}
const rootFiles = exists(DIST) ? fs.readdirSync(DIST) : [];
assert(rootFiles.filter((n) => /^[0-9a-f]{32}\.txt$/.test(n)).length === 0, "IndexNow key belongs to hub");
assert(rootFiles.filter((n) => /^google[0-9a-z]+\.html$/.test(n)).length === 0, "GSC file belongs to hub");

console.log(`\n${failures === 0 ? "PASS" : "FAIL"} — ${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
