/* 静的サイトビルド（Node、依存なし）。
   実データから固定シードでサンプル住所を生成して初期 HTML に埋め込み、
   言語ごとに独立した正規 URL と hreflang を出力する。

   出力は「四本の顶级ディレクトリ」：dist/jp/ dist/en/ dist/zh-cn/ dist/zh-tw/。
   これは 2026-12-28 時点の線上・収録済み URL であり、構造は凍結（動かさない）。
   資産（style.css / tools / data）と sitemap.xml・404 は dist/jp/ の下に一つだけ。
   robots.txt・sitemap-index.xml・IndexNow キー・Search Console 検証ファイルは hub 单元が持つ。 */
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

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(__dirname, "src");
const BUILD_DATA = path.join(__dirname, "data", "build");
const DIST = path.join(__dirname, "dist");
const PREFIX = COUNTRY_PATH.replace(/^\//, ""); // "jp"
const SAMPLE_SEED = 20261223;
const SAMPLE_COUNT = 3;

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

function buildSampleHtml(lang) {
  const chunk = readData(path.join("addr", "13.json"));
  const names = readData("names.json");
  const base = {
    gender: "random", withName: true, withPhone: true, withEmail: false,
  };
  const plain = generateMany(makeRng(SAMPLE_SEED), chunk, names,
    { ...base, withBuilding: false }, 80);
  const withB = generateMany(makeRng(SAMPLE_SEED), chunk, names,
    { ...base, withBuilding: true }, 80);

  const isLandmark = (a) => a.building === null && a.numberCompact === "";
  const picked = [];
  const add = (a) => { if (a && picked.length < SAMPLE_COUNT) picked.push(a); };

  add(plain.find((a) => !isLandmark(a)));
  add(withB.find((a) => a.building !== null));
  add(withB.find(isLandmark));
  for (const a of [...plain, ...withB]) {
    if (picked.length >= SAMPLE_COUNT) break;
    if (!picked.includes(a)) add(a);
  }
  return picked.slice(0, SAMPLE_COUNT).map((a, i) => renderCard(a, i, false, lang.dict.card)).join("");
}

function navMarkup(lang) {
  const d = lang.dict.layout;
  const views = [["home", d.nav.home], ["sources", d.nav.sources], ["about", d.nav.about], ["privacy", d.nav.privacy]];
  return views.map(([view, label]) =>
    `<a href="${langPath(lang, view)}">${label}</a>`).join("\n      ");
}

function switcherMarkup(lang, view) {
  return LANGS.map((l) => {
    const current = l.code === lang.code;
    const cur = current ? ' aria-current="page"' : "";
    return `<a href="${langPath(l, view)}"${cur}>${l.label}</a>`;
  }).join("\n      ");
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
    .map((s) => `<script type="module" src="${s}"></script>`)
    .join("\n");
  const scripts = dictScript + (modules ? "\n" + modules : "");

  const nav = navMarkup(lang);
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
    "{{switcherLabel}}": d.switcherLabel,
    "{{homePath}}": langPath(lang, "home"),
    "{{nav}}": nav,
    "{{switcher}}": switcherMarkup(lang, page.view),
    "{{footerNote}}": d.footerNote,
    "{{footerBottom}}": d.footerBottom,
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
    path.join(DIST, PREFIX, "sitemap.xml"),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    "utf8",
  );
}

function writeNotFound() {
  const en = LANGS.find((l) => l.code === "en");
  const t = en.dict.notfound;
  const dir = path.join(DIST, PREFIX);
  ensureDir(dir);
  fs.writeFileSync(
    path.join(dir, "404.html"),
    `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(t.title)}</title>
<meta name="robots" content="noindex"><link rel="stylesheet" href="/jp/style.css"></head>
<body><main class="container section"><h1>${esc(t.h1)}</h1>
<p class="lead">${esc(t.lead)}<a href="${langPath(en, "home")}">${esc(t.backLink)}</a>。</p></main></body></html>`,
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

  // 静的アセット（すべて /jp/ 前缀の下に置く）
  const assetRoot = path.join(DIST, PREFIX);
  ensureDir(assetRoot);
  fs.copyFileSync(path.join(SRC, "style.css"), path.join(assetRoot, "style.css"));
  copyDir(path.join(SRC, "tools"), path.join(assetRoot, "tools"));
  copyDir(BUILD_DATA, path.join(assetRoot, "data"));

  console.log("built", pages.length, "pages ->", DIST, "(prefix /" + PREFIX + "/)");
}

main();
