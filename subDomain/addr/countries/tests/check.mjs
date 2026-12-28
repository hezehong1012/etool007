/* addr-countries 回归测试（Node，无依赖）。
   合并产物必须满足：每国最小页面集齐全、页面自包含（资产与内链都在本国前缀下）、
   恰好一个 h1、canonical 自指、sitemap 只列本国可索引页、根目录只有国家目录。

   前置：先跑 node scripts/build-countries.mjs */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { COUNTRIES, FORBIDDEN_ROOTS, FORBIDDEN_FILES, OUT_DIR, SITE, NAV } from "../src/countries.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const ADDR_ROOT = path.join(ROOT, "..");   // subDomain/addr，各国单元源码在这里
const WRANGLER = path.join(ROOT, "wrangler.toml");

let failures = 0;
let passes = 0;
function assert(cond, msg) {
  if (cond) passes++;
  else { failures++; console.error("FAIL:", msg); }
}

const readText = (p) => fs.readFileSync(p, "utf8");
const exists = (p) => fs.existsSync(p);

assert(exists(OUT_DIR), "merged dist exists (run scripts/build-countries.mjs)");

/* 1. 根目录形状：只有国家目录 */
const rootEntries = fs.readdirSync(OUT_DIR, { withFileTypes: true });
for (const e of rootEntries) {
  assert(e.isDirectory(), "root entry is a directory: " + e.name);
  assert(!FORBIDDEN_ROOTS.includes(e.name), "no frozen japan root in countries dist: " + e.name);
  assert(COUNTRIES.some((c) => c.code === e.name), "only registered countries at root: " + e.name);
}
for (const f of FORBIDDEN_FILES) {
  assert(!exists(path.join(OUT_DIR, f)), f + " must be served by hub, not countries");
}
assert(!fs.readdirSync(OUT_DIR).some((n) => /^[0-9a-f]{32}\.txt$/.test(n)), "IndexNow key belongs to hub");
assert(!fs.readdirSync(OUT_DIR).some((n) => /^google[0-9a-z]+\.html$/.test(n)), "GSC file belongs to hub");

/* 2. 每国：最小页面集 + 页面自包含 + 结构 */
const forbiddenForeign = (own, href) => {
  const m = href.match(/^\/([a-z-]{2,6})\//);
  return m && COUNTRIES.some((c) => c.code === m[1]) && m[1] !== own;
};

for (const c of COUNTRIES) {
  const dir = path.join(OUT_DIR, c.code);
  for (const rel of ["index.html", "sources/index.html", "sitemap.xml", "style.css", "tools/address-gen.js"]) {
    assert(exists(path.join(dir, rel)), `${c.code}/${rel} exists`);
  }

  const pages = [];
  const stack = [dir];
  while (stack.length) {
    const d = stack.pop();
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const abs = path.join(d, e.name);
      if (e.isDirectory()) stack.push(abs);
      else if (e.name === "index.html") pages.push(abs);
    }
  }
  assert(pages.length >= 2, `${c.code} has at least 2 pages (got ${pages.length})`);

  for (const abs of pages) {
    const rel = path.relative(OUT_DIR, abs).split(path.sep).join("/"); // us/sources/index.html
    const urlPath = "/" + rel.replace(/index\.html$/, "");
    const html = readText(abs);

    assert(/<title>[^<]+<\/title>/.test(html), "title " + urlPath);
    const h1 = (html.match(/<h1[\s>]/g) || []).length;
    assert(h1 === 1, `exactly one h1 at ${urlPath} (got ${h1})`);

    const canon = (html.match(/<link rel="canonical" href="([^"]+)"/) || [])[1];
    assert(canon === SITE + urlPath, `self canonical ${urlPath} -> ${canon}`);

    // 资产与脚本必须在本国前缀下，否则合并后会出现跨单元引用
    for (const m of html.matchAll(/(?:href|src)="(\/[^"?]*\.(?:css|js))(?:\?[^"]*)?"/g)) {
      const href = m[1];
      assert(href.startsWith("/" + c.code + "/"), `${urlPath} asset inside /${c.code}/: ${href}`);
      assert(!forbiddenForeign(c.code, href), `${urlPath} asset not in another country: ${href}`);
    }
    // 链接允许页脚的多国导航（NAV 白名单），其余不得跨到别的国家
    const navPaths = new Set(NAV.map((n) => n.path));
    for (const m of html.matchAll(/<a href="(\/[^"#?]*)"/g)) {
      if (navPaths.has(m[1])) continue;
      assert(!forbiddenForeign(c.code, m[1]), `${urlPath} link not jumping to another country: ${m[1]}`);
    }

    // privacy 必须 noindex 且不进 sitemap；其他页不得 noindex
    if (/\/privacy\/$/.test(urlPath)) {
      assert(/<meta name="robots" content="noindex,follow"/.test(html), "privacy noindex " + urlPath);
    } else {
      assert(!/noindex/i.test(html), "no noindex at " + urlPath);
    }
  }

  /* 3. sitemap：只列本国、只列可索引、每个 loc 都真有文件 */
  const sm = readText(path.join(dir, "sitemap.xml"));
  const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert(locs.length >= 2, `${c.code} sitemap has entries (got ${locs.length})`);
  for (const loc of locs) {
    assert(loc.startsWith(SITE + "/" + c.code + "/"), `${c.code} sitemap loc inside own prefix: ${loc}`);
    assert(!/\/privacy\/$/.test(loc), `${c.code} sitemap has no privacy: ${loc}`);
    const rel = loc.slice((SITE + "/" + c.code + "/").length);
    const file = path.join(dir, rel, "index.html");
    assert(exists(file), `${c.code} sitemap loc has a file: ${loc}`);
  }
}

/* 3.5 前端脚本里的数据根路径必须是本国前缀
   （历史事故：uk 的 address-gen.js 里 BASE 被复制成 "/us"，页面初始化直接 404） */
const OTHER_ROOTS = COUNTRIES.map((x) => x.code).concat(FORBIDDEN_ROOTS);
for (const c of COUNTRIES) {
  const toolsDir = path.join(OUT_DIR, c.code, "tools");
  for (const f of fs.readdirSync(toolsDir)) {
    if (!f.endsWith(".js")) continue;
    const src = readText(path.join(toolsDir, f));
    for (const other of OTHER_ROOTS) {
      if (other === c.code) continue;
      const needles = ['"/' + other + "/", "'/" + other + "/", "`/" + other + "/"];
      assert(!needles.some((n) => src.includes(n)),
        `${c.code}/tools/${f} must not reference /${other}/`);
    }
  }
}

/* 3.6 地区下拉：三国共用一个可搜索组件，分组必须覆盖本国全部条目
   （下拉是第一屏主控件，坏掉了页面看起来还是「正常」的，所以必须由回归守住） */
const comboRef = readText(path.join(ADDR_ROOT, "us", "src", "tools", "combobox.js"));
for (const c of COUNTRIES) {
  const f = path.join(ADDR_ROOT, c.code, "src", "tools", "combobox.js");
  assert(exists(f), `${c.code} ships tools/combobox.js`);
  if (exists(f)) assert(readText(f) === comboRef, `${c.code} combobox.js is byte-identical to us`);
}

const DATA_SPEC = {
  us: { file: "states.json", key: "abbr" },
  uk: { file: "areas.json", key: "c" },
  fr: { file: "departements.json", key: "c" },
};

for (const c of COUNTRIES) {
  const html = readText(path.join(OUT_DIR, c.code, "index.html"));
  assert(/<input[^>]*id="state-select"[^>]*role="combobox"/.test(html),
    `${c.code} state selector is a combobox input`);
  assert(/id="state-list"[^>]*role="listbox"/.test(html), `${c.code} has a listbox for the selector`);

  const spec = DATA_SPEC[c.code];
  const rows = JSON.parse(readText(path.join(OUT_DIR, c.code, "data", spec.file)));
  const regions = await import(
    pathToFileURL(path.join(ADDR_ROOT, c.code, "src", "tools", "regions.js")).href);
  const unmapped = rows.filter((r) => !regions.groupOf(r[spec.key]));
  assert(unmapped.length === 0, `${c.code} every entry maps to a group (unmapped ${unmapped.length})`);

  if (regions.REGION_ORDER) {
    const used = new Set(rows.map((r) => regions.groupOf(r[spec.key])));
    assert([...used].every((g) => regions.REGION_ORDER.includes(g)),
      `${c.code} every used group is declared in REGION_ORDER`);
    assert(regions.REGION_ORDER.every((g) => used.has(g)),
      `${c.code} REGION_ORDER has no empty group`);
  }
}

/* 4. wrangler 路由与注册表一致（新增国家忘加路由 -> 直接失败） */
const toml = readText(WRANGLER);
for (const c of COUNTRIES) {
  assert(toml.includes(`addr.etool007.com/${c.code}"`), `route for /${c.code}`);
  assert(toml.includes(`addr.etool007.com/${c.code}/*"`), `route for /${c.code}/*`);
}
for (const r of FORBIDDEN_ROOTS) {
  assert(!toml.includes(`addr.etool007.com/${r}"`), `countries must not claim /${r}`);
  assert(!toml.includes(`addr.etool007.com/${r}/*"`), `countries must not claim /${r}/*`);
}
assert(!/addr\.etool007\.com\/\*"/.test(toml), "countries must not claim /* (hub owns it)");

console.log(`\n${failures === 0 ? "PASS" : "FAIL"} — ${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
