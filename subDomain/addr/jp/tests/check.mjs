/* 回帰テスト（Node、依存なし）。
   構造・メタ・hreflang・データ整合性に加え、公式CSVの物理行への「抜き取り照合」を実際に行う。
   本单元は /jp/ 前缀だけを担当するため、根級ファイル（robots/key/検証ファイル）は持たない。 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { LANGS, INDEXABLE_VIEWS, langPath, SITE, COUNTRY_PATH, FROZEN_ROOTS } from "../src/i18n/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const DIST = path.join(ROOT, "dist");
const PREFIX = COUNTRY_PATH.replace(/^\//, "");
const DIST_UNIT = path.join(DIST, PREFIX);
const BUILD = path.join(ROOT, "data", "build");
const RAW_KEN = path.join(ROOT, "data", "raw", "ken", "KEN_ALL.CSV");

let failures = 0;
let passes = 0;
function assert(cond, msg) {
  if (cond) { passes++; }
  else { failures++; console.error("FAIL:", msg); }
}

/* RFC4180 簡易パーサ（引用符・カンマ対応） */
function parseCSV(text) {
  const rows = [];
  let row = [], field = "", inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQ = false;
      } else field += c;
    } else if (c === '"') inQ = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
    else if (c === "\r") { /* skip */ }
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows;
}

function readText(p) { return fs.readFileSync(p, "utf8"); }
function readJSON(p) { return JSON.parse(readText(p)); }
function exists(p) { return fs.existsSync(p); }

/* 0. 凍結 URL の形：言語は顶级（/jp/ /en/ /zh-cn/ /zh-tw/）、/jp/{lang}/ に入れ子しない */
assert(FROZEN_ROOTS.length === 4, "four frozen roots");
for (const lang of LANGS) {
  const home = langPath(lang, "home");
  assert(FROZEN_ROOTS.includes(home.replace(/\/$/, "")), "home is a frozen top-level root " + home);
  assert(!/^\/jp\/(en|zh-cn|zh-tw)\//.test(home), "languages must not nest under /jp/: " + home);
}

/* 1. ページ構造（言語 × ビュー） */
const VIEWS = ["home", "sources", "about", "privacy"];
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
    // html lang
    const langAttr = html.match(/<html lang="([^"]+)"/);
    assert(langAttr && langAttr[1] === lang.htmlLang, "html lang " + p + " -> " + (langAttr && langAttr[1]));
    // canonical 自己指し
    const canon = html.match(/<link rel="canonical" href="([^"]+)"/);
    assert(canon && canon[1] === SITE + p, "self canonical " + p + " -> " + (canon && canon[1]));
    // hreflang alternates（4 言語 + x-default）は必ず同一国内に閉じる
    const alts = [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)];
    assert(alts.length === LANGS.length + 1, "hreflang count " + p + " (got " + alts.length + ")");
    const hreflangs = alts.map((a) => a[1]);
    for (const l of LANGS) assert(hreflangs.includes(l.hreflang), "hreflang " + l.hreflang + " in " + p);
    assert(hreflangs.includes("x-default"), "x-default in " + p);
    for (const a of alts) {
      // 日本簇の四本（/jp/ /en/ /zh-cn/ /zh-tw/）のどれかで始まること
      const href = a[2].slice(SITE.length);
      const ok = FROZEN_ROOTS.some((r) => href === r + "/" || href.startsWith(r + "/"));
      assert(ok, "hreflang stays inside the japan cluster " + p + " -> " + a[2]);
    }
    // privacy は noindex、それ以外は index 可能
    if (view === "privacy") {
      assert(/<meta name="robots" content="noindex,follow"/.test(html), "privacy noindex " + p);
    } else {
      assert(!/noindex/i.test(html), "no noindex " + p);
    }
    // スタイルシートはプレフィックス絶対パス
    assert(/<link rel="stylesheet" href="\/jp\/style\.css">/.test(html), "stylesheet is /jp/ prefixed " + p);
    // JSON-LD はパース可能
    const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    if (ld) { let ok = true; try { JSON.parse(ld[1]); } catch { ok = false; } assert(ok, "jsonld parse " + p); }
  }
}

/* 2. データファイル存在 */
assert(exists(path.join(BUILD, "prefectures.json")), "prefectures.json");
assert(exists(path.join(BUILD, "names.json")), "names.json");
assert(exists(path.join(BUILD, "manifest.json")), "manifest.json");
assert(exists(path.join(DIST_UNIT, "data", "addr")), "addr chunks copied");

const prefectures = readJSON(path.join(BUILD, "prefectures.json"));
const names = readJSON(path.join(BUILD, "names.json"));
const manifest = readJSON(path.join(BUILD, "manifest.json"));

assert(prefectures.length === 47, "47 prefectures (got " + prefectures.length + ")");
assert(names.surnames.length > 50 && names.male.length > 30 && names.female.length > 30, "name lists populated");
assert(manifest.length === 3, "manifest has 3 datasets");

/* 3. チャンク件数の合計と manifest の整合 */
let sum = 0;
for (const p of prefectures) {
  const chunk = readJSON(path.join(BUILD, "addr", p.c + ".json"));
  assert(chunk.n === chunk.rows.length, "chunk n matches rows " + p.c);
  assert(chunk.n === p.n, "prefecture n matches chunk " + p.c);
  sum += chunk.n;
}
const kenEntry = manifest.find((m) => m.file === "KEN_ALL.CSV");
assert(sum === kenEntry.used_rows, "sum of chunk rows equals manifest used_rows (" + sum + ")");
assert(kenEntry.used_rows + kenEntry.excluded_rows === kenEntry.rows, "used+excluded=source rows");

/* 4. 生ファイルのハッシュが manifest と一致 */
const rawBuf = fs.readFileSync(RAW_KEN);
const hash = crypto.createHash("sha256").update(rawBuf).digest("hex");
assert(hash === kenEntry.sha256, "raw KEN_ALL sha256 matches manifest");

/* 5. 行番号による抜き取り照合（各チャンク先頭行＋ランダム1行） */
const rawText = new TextDecoder("shift-jis").decode(rawBuf);
const rawRows = parseCSV(rawText);
assert(rawRows.length >= kenEntry.rows, "raw CSV row count (" + rawRows.length + ")");
for (const p of prefectures) {
  const chunk = readJSON(path.join(BUILD, "addr", p.c + ".json"));
  const picks = [0, Math.floor(chunk.rows.length / 2)];
  for (const ri of picks) {
    const rec = chunk.rows[ri];
    const lineNo = rec[7];
    const raw = rawRows[lineNo - 1];
    assert(!!raw, "raw line exists " + p.c + ":" + lineNo);
    if (raw) {
      assert(raw[2] === rec[0], "postal matches at line " + lineNo);
      assert(raw[6] === chunk.pref, "prefecture matches at line " + lineNo);
      assert(raw[7] === rec[1], "city matches at line " + lineNo);
    }
  }
}

/* 6. 各言語のサンプルカードが行番号を含む（初期HTMLの実体ある内容） */
for (const lang of LANGS) {
  const homeHtml = htmlByPath[langPath(lang, "home")];
  const srcBadges = homeHtml.match(/KEN_ALL\.CSV (?:line|行) \d+/g) || [];
  assert(srcBadges.length >= 3, lang.code + " sample cards carry source lines (" + srcBadges.length + ")");
  assert(/<div id="sample-region">/.test(homeHtml), lang.code + " sample region present");
  assert(/window\.__I18N__\s*=/.test(homeHtml), lang.code + " runtime dict embedded");
  assert(/\/jp\/tools\/address-gen\.js/.test(homeHtml), lang.code + " generator script uses /jp/ prefix");
}

/* 7. モジュール構文チェック */
for (const f of ["gen-core.js", "card-view.js", "address-gen.js"]) {
  let ok = true;
  try { execFileSync("node", ["--check", path.join(DIST_UNIT, "tools", f)]); } catch { ok = false; }
  assert(ok, "syntax check " + f);
}

/* 8. sitemap：索引可能なページだけを列挙し、privacy は含めない */
const sitemap = readText(path.join(DIST_UNIT, "sitemap.xml"));
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
assert(locs.length === indexablePaths.length, "sitemap loc count " + locs.length + " / " + indexablePaths.length);
for (const p of indexablePaths) {
  assert(locs.includes(SITE + p), "sitemap lists " + p);
}
for (const loc of locs) {
  const pathPart = loc.slice(SITE.length);
  const ok = FROZEN_ROOTS.some((r) => pathPart === r + "/" || pathPart.startsWith(r + "/"));
  assert(ok, "sitemap loc inside the japan cluster " + loc);
  assert(!/\/privacy\/$/.test(loc), "sitemap has no privacy page " + loc);
}

/* 9. 根級ファイルは hub の担当。本单元に混ざっていないこと */
for (const f of ["robots.txt", "sitemap-index.xml"]) {
  assert(!exists(path.join(DIST, f)), "unit must not ship /" + f);
  assert(!exists(path.join(DIST_UNIT, f)), "unit must not ship /jp/" + f);
}
const rootFiles = exists(DIST) ? fs.readdirSync(DIST) : [];
assert(rootFiles.filter((n) => /^[0-9a-f]{32}\.txt$/.test(n)).length === 0, "IndexNow key file belongs to hub");
assert(rootFiles.filter((n) => /^google[0-9a-z]+\.html$/.test(n)).length === 0, "GSC verification file belongs to hub");

console.log(`\n${failures === 0 ? "PASS" : "FAIL"} — ${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
