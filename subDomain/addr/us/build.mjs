/* 静态站点构建（Node，无依赖）。
   输出全部落在 dist/us/ 下：本单元只负责 /us/ 前缀，根级文件（robots.txt、
   sitemap-index.xml、IndexNow key、Search Console 验证文件）由 hub 单元提供。 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { makeRng, generateMany } from "./src/tools/gen-core.js";
import { renderCard } from "./src/tools/card-view.js";
import { buildHome } from "./src/pages/home.mjs";
import { buildTrust } from "./src/pages/trust.mjs";
import {
  LANGS, INDEXABLE_VIEWS, alternates, langPath, SITE, COUNTRY_PATH,
} from "./src/i18n/index.js";
import { NAV, NAV_LABEL } from "../countries/src/countries.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(__dirname, "src");
const BUILD_DATA = path.join(__dirname, "data", "build");
const DIST = path.join(__dirname, "dist");
const PREFIX = COUNTRY_PATH.replace(/^\//, ""); // "us"
const SAMPLE_SEED = 20261227;

/* 静态资源版本号：tools/ 与 style.css 内容一变就变。
   线上静态资源会被边缘和浏览器缓存，HTML 里不带版本号的话，
   用户会拿旧 JS 去跑新页面（本单元刚踩过：旧 address-gen.js + 新字典 = 初始化报错）。 */
function assetVersion() {
  const files = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p); else files.push(p);
    }
  };
  walk(path.join(SRC, "tools"));
  files.push(path.join(SRC, "style.css"));
  const h = crypto.createHash("sha1");
  for (const f of files.sort()) {
    h.update(path.basename(f));
    h.update(fs.readFileSync(f));
  }
  return h.digest("hex").slice(0, 8);
}
const ASSET_V = assetVersion();

function read(rel) {
  return fs.readFileSync(path.join(SRC, rel), "utf8");
}
function readData(rel) {
  return JSON.parse(fs.readFileSync(path.join(BUILD_DATA, rel), "utf8"));
}
function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}
function copyDir(src, dest) {
  ensureDir(dest);
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name);
    const d = path.join(dest, e.name);
    if (e.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

function jsonLd(obj) {
  return `<script type="application/ld+json">${JSON.stringify(obj)}</script>`;
}

/* 样片：取三个大州各一条，覆盖“有名有单元 / 有姓名 / 单行”三种形态 */
const SAMPLE_STATES = ["06", "48", "36"];

function buildSampleHtml(lang) {
  const states = readData("states.json");
  const names = readData("names.json");
  const streets = readData("streets.json");
  const stateNames = {};
  for (const s of states) stateNames[s.abbr] = s.name;
  const assets = { names, streets, stateNames };

  const picks = [
    { gender: "female", withName: true, withPhone: true, withEmail: false, withUnit: true },
    { gender: "male", withName: true, withPhone: true, withEmail: true, withUnit: false },
    { gender: "male", withName: true, withPhone: false, withEmail: false, withUnit: true },
  ];

  return SAMPLE_STATES.map((fips, i) => {
    const chunk = readData(path.join("addr", fips + ".json"));
    const [a] = generateMany(makeRng(SAMPLE_SEED + i), chunk, assets, picks[i], 1);
    return renderCard(a, i, false, lang.dict.card);
  }).join("");
}

/* 页脚「其他地址工具」：把各国工具连成簇，避免孤岛页 */
function countriesNav(lang) {
  const links = NAV.map((n) =>
    `<a href="${n.path}">${esc(n.label[lang.code] || n.label.en)}</a>`).join("\n      ");
  return { label: esc(NAV_LABEL[lang.code] || NAV_LABEL.en), links };
}

function navMarkup(lang) {
  const d = lang.dict.layout;
  const views = [
    ["home", d.nav.home],
    ["sources", d.nav.sources],
    ["privacy", d.nav.privacy],
  ];
  return views.map(([view, label]) =>
    `<a href="${langPath(lang, view)}">${label}</a>`).join("\n      ");
}

function renderPage(page, lang) {
  const d = lang.dict.layout;
  let html = read("layout.html");

  const altHtml = alternates(page.view)
    .map((a) => `<link rel="alternate" hreflang="${a.hreflang}" href="${a.href}">`)
    .join("\n");

  const og = `<meta property="og:title" content="${esc(page.title)}">
<meta property="og:description" content="${esc(page.description)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${SITE}${page.path}">`;

  const robots = page.noindex ? `<meta name="robots" content="noindex,follow">` : "";

  const dictScript = page.view === "home"
    ? `<script>window.__I18N__=${JSON.stringify({ js: lang.dict.js, card: lang.dict.card })}</script>`
    : "";
  const modules = (page.scripts || [])
    .map((s) => `<script type="module" src="${s}?v=${ASSET_V}"></script>`)
    .join("\n");
  const scripts = dictScript + (modules ? "\n" + modules : "");

  const cn = countriesNav(lang);

  const map = {
    "{{htmlLang}}": lang.htmlLang,
    "{{robots}}": robots,
    "{{alternates}}": altHtml,
    "{{title}}": esc(page.title),
    "{{description}}": esc(page.description),
    "{{canonical}}": SITE + page.path,
    "{{og}}": og,
    "{{jsonld}}": page.jsonld ? jsonLd(page.jsonld) : "",
    "{{brand}}": d.brand,
    "{{navLabel}}": d.navLabel,
    "{{homePath}}": langPath(lang, "home"),
    "{{nav}}": navMarkup(lang),
    "{{footerNote}}": d.footerNote,
    "{{footerBottom}}": d.footerBottom,
    "{{countriesLabel}}": cn.label,
    "{{countriesLinks}}": cn.links,
    "{{styleHref}}": "/" + PREFIX + "/style.css?v=" + ASSET_V,
    "{{content}}": page.content.trim(),
    "{{scripts}}": scripts,
  };
  for (const [token, value] of Object.entries(map)) {
    html = html.split(token).join(value);
  }
  return html;
}

function writePages(pages) {
  for (const p of pages) {
    const dir = path.join(DIST, p.page.path.replace(/^\//, ""));
    ensureDir(dir);
    fs.writeFileSync(path.join(dir, "index.html"), renderPage(p.page, p.lang), "utf8");
  }
}

/* sitemap 只列可索引页（privacy 是 noindex，不进 sitemap） */
function writeSitemap(pages, lastmod) {
  ensureDir(path.join(DIST, PREFIX));
  const urls = pages
    .filter((p) => INDEXABLE_VIEWS.includes(p.page.view))
    .map((p) => {
      const priority = p.page.view === "home" ? "1.0" : "0.8";
      return `  <url><loc>${SITE}${p.page.path}</loc><lastmod>${lastmod}</lastmod><changefreq>monthly</changefreq><priority>${priority}</priority></url>`;
    }).join("\n");
  fs.writeFileSync(
    path.join(DIST, PREFIX, "sitemap.xml"),    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    "utf8",
  );
}

function writeNotFound() {
  const lang = LANGS[0];
  const t = lang.dict.notfound;
  const dir = path.join(DIST, PREFIX);
  ensureDir(dir);
  fs.writeFileSync(
    path.join(dir, "404.html"),
    `<!doctype html><html lang="${lang.htmlLang}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(t.title)}</title>
<meta name="robots" content="noindex"><link rel="stylesheet" href="/${PREFIX}/style.css?v=${ASSET_V}"></head>
<body><main class="container site-main"><p class="muted">404</p><h1>${esc(t.h1)}</h1>
<p class="lead">${esc(t.lead)}<a href="${langPath(lang, "home")}">${esc(t.backLink)}</a>.</p></main></body></html>`,
    "utf8",
  );
}

function main() {
  fs.rmSync(DIST, { recursive: true, force: true });
  ensureDir(DIST);

  const manifest = readData("manifest.json");
  const lastmod = manifest[0].built_at;
  const pages = [];

  for (const lang of LANGS) {
    const sampleHtml = buildSampleHtml(lang);
    const home = buildHome(sampleHtml, lang);
    const trust = buildTrust(manifest, lang);
    pages.push({ page: home, lang }, ...trust.map((p) => ({ page: p, lang })));
  }

  writePages(pages);
  writeSitemap(pages, lastmod);
  writeNotFound();

  // 静态资源：全部落在 /us/ 前缀下
  const assetRoot = path.join(DIST, PREFIX);
  ensureDir(assetRoot);
  fs.copyFileSync(path.join(SRC, "style.css"), path.join(assetRoot, "style.css"));
  copyDir(path.join(SRC, "tools"), path.join(assetRoot, "tools"));
  copyDir(BUILD_DATA, path.join(assetRoot, "data"));

  console.log("built", pages.length, "pages ->", DIST, "(prefix /" + PREFIX + "/)");
}

main();
