/* hub 构建：根路径国家入口 + 根级 SEO 文件。
   站点地图分层：/sitemap.xml 只列根页面，/sitemap-index.xml 汇总各国家单元的 sitemap。 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SITE, COUNTRIES, SITEMAPS } from "./src/countries.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(__dirname, "src");
const DIST = path.join(__dirname, "dist");
const BUILT_AT = "2026-12-27";

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

const TITLE = "Fake address generators by country — Japan, US, UK, France";
const DESCRIPTION =
  "Free fake address generators for Japan, the United States, the United Kingdom and France. Every address is built from an official postal or census file and shows the source line it came from.";

const FAQ = [
  {
    q: "What is a fake address generator used for?",
    a: "Mostly software testing: filling checkout forms, seeding staging databases, producing screenshots and demos without touching real customer records. It is also used by writers and designers who need plausible-looking sample data.",
  },
  {
    q: "Are the addresses traceable?",
    a: "The geographic part is. Each country page names the official file it draws from and prints the physical line number on every result, so you can download the same file and check the row yourself. The person, street number and contact details are generated and fictional.",
  },
  {
    q: "Why is there one page per country instead of one global generator?",
    a: "Address formats and source registries are national. A ZIP Code Tabulation Area behaves nothing like a Japanese 郵便番号, and the official data behind each country has its own licence and update cycle. Keeping a country per section means the data, the format rules and the verification steps stay honest for each of them.",
  },
];

function countryCard(c) {
  return `<article class="country-card">
  <h2><a href="${c.path}">${esc(c.headline)}</a></h2>
  <p class="country-meta">${esc(c.name)} · ${esc(c.langs.join(" · "))}</p>
  <p>${esc(c.summary)}</p>
  <p class="country-sample"><code>${esc(c.sample)}</code></p>
  <p class="country-data">${esc(c.data)}</p>
</article>`;
}

function buildIndex() {
  const cards = COUNTRIES.map(countryCard).join("\n");
  const faq = FAQ.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join("\n");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(TITLE)}</title>
<meta name="description" content="${esc(DESCRIPTION)}">
<link rel="canonical" href="${SITE}/">
<meta property="og:title" content="${esc(TITLE)}">
<meta property="og:description" content="${esc(DESCRIPTION)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${SITE}/">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' rx='20' fill='%231d4ed8'/%3E%3Ctext x='50' y='70' font-size='48' text-anchor='middle' fill='white' font-family='sans-serif'%3E%E4%BD%8F%3C/text%3E%3C/svg%3E">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">${JSON.stringify({
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Address generators by country",
    url: SITE + "/",
  })}</script>
</head>
<body>
<header class="site-header">
  <div class="container header-inner">
    <a class="brand" href="/"><span class="brand-mark">住</span><span>Address generators</span></a>
    <nav class="site-nav" aria-label="Countries">
      ${COUNTRIES.map((c) => `<a href="${c.path}">${esc(c.name)}</a>`).join("\n      ")}
    </nav>
  </div>
</header>
<main class="container site-main">
<section class="tool-hero">
  <h1>Fake address generators, one per country</h1>
  <p class="lead">Pick a country to generate random addresses in its native format. Each generator is built on that country's official postal or census file, and every result shows the exact line it was taken from, so the geography can be checked rather than trusted.</p>
</section>

<section class="country-grid">
${cards}
</section>

<section class="prose">
  <h2>How these generators are built</h2>
  <p>Each country is a separate worker with its own data set, its own URL prefix and its own source page. The generator itself is a small script that runs in your browser: the data files are static downloads, and nothing you generate is sent anywhere.</p>
  <p>The rule across every country is the same. Geography comes from an official file — Japan Post for Japanese postal codes, the U.S. Census Bureau for ZIP Code Tabulation Areas, the ONS Postcode Directory for UK postcodes and the La Poste postal code base for France — and every card prints the physical line number of the record it used. Street numbers, names, phone numbers and emails are generated locally, and phone numbers stay inside ranges reserved for fiction so a generated number cannot ring a real person.</p>
  <p>If you need to audit the data, open the source page of a country. It lists the file name, size, SHA-256 hash, row count and the exact steps to reproduce a sample by hand.</p>

  <h2>Languages and URL structure</h2>
  <p>Country comes first in the path and language comes second, so the same generator in another language never competes with a different country's page. Japanese addresses are available at <code>/jp/</code>, <code>/jp/en/</code>, <code>/jp/zh-cn/</code> and <code>/jp/zh-tw/</code>; the United States is English only at <code>/us/</code>, the United Kingdom at <code>/uk/</code> and France at <code>/fr/</code>. Language variants of one country point at each other with hreflang; different countries never do, because they are not translations of the same content.</p>

  <h2>Questions</h2>
  ${faq}
</section>
</main>
<footer class="site-footer">
  <div class="container footer-inner">
    <div>
      <div class="footer-brand">Address generators</div>
      <p class="footer-note">Generated addresses are fictional. Geography comes from official public files; names, street numbers and phone numbers are synthetic.</p>
    </div>
    <nav class="footer-links" aria-label="Countries">
      ${COUNTRIES.map((c) => `<a href="${c.path}">${esc(c.name)}</a>`).join("\n      ")}
    </nav>
  </div>
  <div class="container footer-bottom">
    <small>Not affiliated with Japan Post, the United States Postal Service, the U.S. Census Bureau, the Office for National Statistics, Royal Mail, La Poste, Ofcom or ARCEP.</small>
  </div>
</footer>
</body>
</html>
`;
}

function buildSitemap() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${SITE}/</loc><lastmod>${BUILT_AT}</lastmod><changefreq>monthly</changefreq><priority>1.0</priority></url>
</urlset>
`;
}

function buildSitemapIndex() {
  const items = [`${SITE}/sitemap.xml`, ...SITEMAPS]
    .map((loc) => `  <sitemap><loc>${loc}</loc><lastmod>${BUILT_AT}</lastmod></sitemap>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${items}
</sitemapindex>
`;
}

function main() {
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });

  fs.writeFileSync(path.join(DIST, "index.html"), buildIndex(), "utf8");
  fs.writeFileSync(
    path.join(DIST, "robots.txt"),
    `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap-index.xml\n`,
    "utf8",
  );
  fs.writeFileSync(path.join(DIST, "sitemap.xml"), buildSitemap(), "utf8");
  fs.writeFileSync(path.join(DIST, "sitemap-index.xml"), buildSitemapIndex(), "utf8");

  fs.copyFileSync(path.join(SRC, "worker.js"), path.join(DIST, "_worker.js"));
  fs.copyFileSync(path.join(SRC, "style.css"), path.join(DIST, "style.css"));

  // IndexNow キー（ルートに置くことで、この host 配下どのプレフィックスの URL も申請できる）
  const key = fs.readFileSync(path.join(__dirname, ".indexnow-key"), "utf8").trim();
  fs.writeFileSync(path.join(DIST, key + ".txt"), key, "utf8");

  // Search Console の所有権確認ファイル（URL プレフィックス資産用、ルート必須）
  const gsc = fs.readdirSync(SRC).filter((n) => /^google[0-9a-zA-Z]+\.html$/.test(n));
  for (const f of gsc) fs.copyFileSync(path.join(SRC, f), path.join(DIST, f));

  // 404（ルート直下のパスで見つからないとき用）
  fs.writeFileSync(
    path.join(DIST, "404.html"),
    `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Page not found — Address generators</title>
<meta name="robots" content="noindex"><link rel="stylesheet" href="/style.css"></head>
<body><main class="container site-main"><p class="muted">404</p><h1>Page not found</h1>
<p class="lead">That URL does not exist. <a href="/">Pick a country</a> to start generating.</p></main></body></html>`,
    "utf8",
  );

  console.log("hub built ->", DIST);
}

main();
