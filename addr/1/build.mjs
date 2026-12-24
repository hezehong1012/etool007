/* etool007 static site builder
   - 输出 dist/：纯静态，首屏内容全部在 HTML 里（不依赖 JS 渲染）
   - sitemap 只收 indexable 页面；lastmod 取数据集构建日期，不随每次 build 刷新
   - 每页：自指 canonical、唯一 title/description、单一 h1、JSON-LD 与可见内容一致
*/
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, copyFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { pages } from "./src/pages.mjs";

const ROOT = dirname(fileURLToPath(import.meta.url));
const SRC = join(ROOT, "src");
const DIST = join(ROOT, "dist");
const DATA = join(ROOT, "data", "build");
const SITE = "https://etool007.com";
const BRAND = "etool007";

const manifest = JSON.parse(readFileSync(join(DATA, "manifest.json"), "utf8"));
/* lastmod：数据集最近构建日期。同一批数据多次 build 不会刷新，避免 lastmod 失真 */
const LAST = manifest.reduce((a, m) => (m.built_at > a ? m.built_at : a), "2026-01-01");
const totalRows = manifest.reduce((a, m) => a + (m.rows || 0), 0);

const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/* 资源指纹：CSS/JS 内容一变，?v= 就变，避免 1 小时缓存把旧脚本留给用户 */
import { createHash } from "node:crypto";
const assetFiles = [join(SRC, "style.css"), join(SRC, "app.js")];
for (const f of readdirSync(join(SRC, "tools"))) assetFiles.push(join(SRC, "tools", f));
const ASSETV = createHash("sha1")
  .update(assetFiles.map((f) => readFileSync(f)).join(""))
  .digest("hex")
  .slice(0, 8);

const NAV = [
  { href: "/", label: "Tools" },
  { href: "/sources", label: "Sources" },
  { href: "/about", label: "About" },
];

function nav(current) {
  return NAV.map((n) => `<a href="${n.href}"${n.href === current ? ' aria-current="page"' : ""}>${n.label}</a>`).join("");
}

function layout(p) {
  const canonical = SITE + (p.path === "/" ? "/" : p.path);
  const tpl = readFileSync(join(SRC, "layout.html"), "utf8");
  const jsonld = p.jsonld
    ? `<script type="application/ld+json">${JSON.stringify(p.jsonld).replace(/</g, "\\u003c")}</script>`
    : "";
  const scripts = (p.scripts || []).map((s) => `<script src="/js/${s}?v=${ASSETV}" defer></script>`).join("\n");
  const rep = (s, token, value) => s.split(token).join(value);
  let out = tpl;
  out = rep(out, "{{TITLE}}", esc(p.title));
  out = rep(out, "{{DESC}}", esc(p.desc));
  out = rep(out, "{{CANON}}", esc(canonical));
  out = rep(out, "{{ROBOTS}}", p.indexable === false ? '<meta name="robots" content="noindex, follow">' : "");
  out = rep(out, "{{NAV}}", nav(p.path === "/" ? "/" : "/" + p.path.split("/")[1]));
  out = rep(out, "{{BODY}}", p.body({ manifest, totalRows, last: LAST }));
  out = rep(out, "{{JSONLD}}", jsonld);
  out = rep(out, "{{SCRIPTS}}", scripts);
  out = rep(out, "{{LAST}}", LAST);
  out = rep(out, "{{ASSETV}}", ASSETV);
  return out;
}

function copyDir(from, to) {
  if (!existsSync(from)) return;
  mkdirSync(to, { recursive: true });
  for (const f of readdirSync(from)) {
    const a = join(from, f), b = join(to, f);
    if (statSync(a).isDirectory()) copyDir(a, b);
    else copyFileSync(a, b);
  }
}

if (existsSync(DIST)) rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST, { recursive: true });

const written = [];
for (const p of pages) {
  const rel = p.path === "/" ? "index.html" : join(p.path.replace(/^\//, ""), "index.html");
  const out = join(DIST, rel);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, layout(p));
  written.push({ path: p.path, file: rel, indexable: p.indexable !== false, title: p.title });
}

/* 静态资源与数据 */
mkdirSync(join(DIST, "js"), { recursive: true });
copyFileSync(join(SRC, "style.css"), join(DIST, "style.css"));
copyFileSync(join(SRC, "app.js"), join(DIST, "js", "app.js"));
copyDir(join(SRC, "tools"), join(DIST, "js"));
copyDir(DATA, join(DIST, "data"));

/* 404：不索引 */
writeFileSync(join(DIST, "404.html"), `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Not found — ${BRAND}</title>
<meta name="robots" content="noindex"><link rel="stylesheet" href="/style.css"></head>
<body><main class="wrap section narrow"><p class="eyebrow">404</p><h1>That page is not here</h1>
<p class="lead">The tool may have moved, or the link is wrong. Start from the <a href="/">tool index</a>.</p></main></body></html>`);

/* IndexNow key：部署时放在站点根，供 Bing/Yandex 验证 */
if (existsSync(join(ROOT, ".indexnow-key"))) {
  const key = readFileSync(join(ROOT, ".indexnow-key"), "utf8").trim();
  if (key) writeFileSync(join(DIST, `${key}.txt`), key);
}

/* sitemap：只列可索引页，loc 为 canonical */
const urls = written.filter((w) => w.indexable).map((w) =>
  `  <url><loc>${SITE}${w.path === "/" ? "/" : w.path}</loc><lastmod>${LAST}</lastmod><changefreq>monthly</changefreq><priority>${w.path === "/" ? "1.0" : "0.8"}</priority></url>`
).join("\n");
writeFileSync(join(DIST, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`);

writeFileSync(join(DIST, "robots.txt"), `User-agent: *
Allow: /

Sitemap: ${SITE}/sitemap.xml
`);

/* UI 设计上 404 由 Worker 处理；静态托管时也支持 */
writeFileSync(join(DIST, "_headers"), `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: DENY

/style.css
  Cache-Control: public, max-age=3600

/js/*
  Cache-Control: public, max-age=3600

/data/*
  Cache-Control: public, max-age=86400
`);

console.log(`build ok — ${written.length} pages, ${written.filter((w) => w.indexable).length} indexable, lastmod ${LAST}`);
for (const w of written) console.log(`  ${w.indexable ? " " : "x"} ${w.path}`);
