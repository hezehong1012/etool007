/* 静的サイトビルド（Node、依存なし）。
   実データから固定シードでサンプル住所を生成して初期 HTML に埋め込むことで、
   JS 無効時でも実体のある内容が表示され、クローラが初回 HTML から読み取れるようにする。 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { makeRng, generateMany } from "./src/tools/gen-core.js";
import { renderCard } from "./src/tools/card-view.js";
import { buildHome } from "./src/pages/home.mjs";
import { buildTrust } from "./src/pages/trust.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(__dirname, "src");
const BUILD_DATA = path.join(__dirname, "data", "build");
const DIST = path.join(__dirname, "dist");
const SITE = "https://addr.etool007.com";
const BASE = "/jp";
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

function buildSampleHtml() {
  // 東京チャンクから固定シードで候補を作り、多様性（通常町・建物付き・ランドマーク）
  // を示す 3 件を決定論的に選ぶ。
  const chunk = readData(path.join("addr", "13.json"));
  const names = readData("names.json");
  const base = {
    gender: "random", withName: true, withPhone: true, withEmail: false,
  };
  // 建物なしプールと建物ありプールを同じシードで作る
  const plain = generateMany(makeRng(SAMPLE_SEED), chunk, names,
    { ...base, withBuilding: false }, 80);
  const withB = generateMany(makeRng(SAMPLE_SEED), chunk, names,
    { ...base, withBuilding: true }, 80);

  const isLandmark = (a) => a.building === null && a.numberCompact === "";
  const picked = [];
  const add = (a) => { if (a && picked.length < SAMPLE_COUNT) picked.push(a); };

  add(plain.find((a) => !isLandmark(a)));        // 通常の住所（建物名なし）
  add(withB.find((a) => a.building !== null));   // 集合住宅名あり
  add(withB.find(isLandmark));                   // ランドマーク
  for (const a of [...plain, ...withB]) {
    if (picked.length >= SAMPLE_COUNT) break;
    if (!picked.includes(a)) add(a);
  }
  return picked.slice(0, SAMPLE_COUNT).map((a, i) => renderCard(a, i, false)).join("");
}

function renderPage(page) {
  let html = read("layout.html");
  const og = `<meta property="og:title" content="${esc(page.title)}">
<meta property="og:description" content="${esc(page.description)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${SITE}${page.path === "/" ? "/" : page.path}">`;
  const scripts = (page.scripts || [])
    .map((s) => `<script type="module" src="${s}"></script>`)
    .join("\n");

  html = html
    .replace("{{title}}", esc(page.title))
    .replace("{{description}}", esc(page.description))
    .replace("{{canonical}}", SITE + page.path)
    .replace("{{og}}", og)
    .replace("{{jsonld}}", page.jsonld ? jsonLd(page.jsonld) : "")
    .replace("{{content}}", page.content.trim())
    .replace("{{scripts}}", scripts);
  return html;
}

function writePages(pages) {
  for (const p of pages) {
    const dir = path.join(DIST, p.path);
    ensureDir(dir);
    fs.writeFileSync(path.join(dir, "index.html"), renderPage(p), "utf8");
  }
}

function writeSitemap(pages, lastmod) {
  const urls = pages
    .map((p) => {
      const priority = p.path === `${BASE}/` ? "1.0" : "0.8";
      return `  <url><loc>${SITE}${p.path}</loc><lastmod>${lastmod}</lastmod><changefreq>monthly</changefreq><priority>${priority}</priority></url>`;
    })
    .join("\n");
  fs.writeFileSync(
    path.join(DIST, "sitemap.xml"),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    "utf8",
  );
  fs.writeFileSync(
    path.join(DIST, "robots.txt"),
    `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`,
    "utf8",
  );
}

function writeIndexNowKey() {
  const keyPath = path.join(__dirname, ".indexnow-key");
  if (fs.existsSync(keyPath)) {
    const key = fs.readFileSync(keyPath, "utf8").trim();
    if (key) fs.writeFileSync(path.join(DIST, `${key}.txt`), key, "utf8");
  }
}

function writeGoogleVerification() {
  const src = path.join(SRC, "google69e135a5e3b76ec1.html");
  if (fs.existsSync(src)) fs.copyFileSync(src, path.join(DIST, "google69e135a5e3b76ec1.html"));
}

function writeNotFound() {
  fs.writeFileSync(
    path.join(DIST, "404.html"),
    `<!doctype html><html lang="ja"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>ページが見つかりません｜日本住所ジェネレーター</title>
<meta name="robots" content="noindex"><link rel="stylesheet" href="/style.css"></head>
<body><main class="container section"><p class="eyebrow">404</p><h1>ページが見つかりません</h1>
<p class="lead">お探しのページは移動・削除されたか、URL が誤っています。<a href="${BASE}/">住所生成ツールへ戻る</a>。</p></main></body></html>`,
    "utf8",
  );
}

function main() {
  fs.rmSync(DIST, { recursive: true, force: true });
  ensureDir(DIST);

  const manifest = readData("manifest.json");
  const lastmod = manifest[0].built_at;
  const sampleHtml = buildSampleHtml();
  const pages = [buildHome(sampleHtml), ...buildTrust(manifest)];

  writePages(pages);
  writeSitemap(pages, lastmod);
  writeIndexNowKey();
  writeGoogleVerification();
  writeNotFound();

  // 静的アセット
  fs.copyFileSync(path.join(SRC, "style.css"), path.join(DIST, "style.css"));
  copyDir(path.join(SRC, "tools"), path.join(DIST, "tools"));
  // データ（prefectures/names/manifest と addr チャンク）
  copyDir(BUILD_DATA, path.join(DIST, "data"));

  console.log("built", pages.length, "pages ->", DIST);
}

main();
