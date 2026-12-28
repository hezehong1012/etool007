/* 合并站点的本地回归：真正按地址抓取三个 Worker 的页面，检查状态码、canonical、
   互相链接、sitemap、404。
   前置：node scripts/preview.mjs 8801 */

const BASE = process.argv[2] || "http://localhost:8801";
const SITE = "https://addr.etool007.com";
const FROZEN = ["/jp/", "/en/", "/zh-cn/", "/zh-tw/"];

let failures = 0;
let passes = 0;
function assert(cond, msg) {
  if (cond) passes++;
  else { failures++; console.error("FAIL:", msg); }
}

async function get(p, opts = {}) {
  const res = await fetch(BASE + p, { redirect: "manual", ...opts });
  const body = res.status === 301 ? "" : await res.text();
  return { status: res.status, location: res.headers.get("location"), body, headers: res.headers };
}

/* 1. 站点入口、日本四根、各国入口、静态资源都能 200 */
const pages = [
  "/",
  "/jp/", "/en/", "/zh-cn/", "/zh-tw/",
  "/jp/sources/", "/en/sources/", "/zh-cn/sources/", "/zh-tw/sources/",
  "/jp/about/", "/zh-tw/about/", "/jp/privacy/", "/en/privacy/",
  "/us/", "/us/sources/", "/us/privacy/",
  "/uk/", "/uk/sources/", "/uk/privacy/",
  "/fr/", "/fr/sources/", "/fr/privacy/",
  "/robots.txt", "/sitemap-index.xml", "/sitemap.xml",
  "/jp/sitemap.xml", "/us/sitemap.xml", "/uk/sitemap.xml", "/fr/sitemap.xml",
  "/jp/style.css", "/jp/tools/address-gen.js", "/jp/tools/gen-core.js", "/jp/tools/card-view.js",
  "/jp/data/prefectures.json", "/jp/data/names.json", "/jp/data/addr/13.json",
  "/us/style.css", "/us/tools/address-gen.js", "/us/data/states.json",
  "/uk/style.css", "/uk/tools/address-gen.js", "/uk/data/areas.json",
  "/fr/style.css", "/fr/tools/address-gen.js", "/fr/data/departements.json",
];
for (const p of pages) {
  const r = await get(p);
  assert(r.status === 200, `${p} -> ${r.status}`);
}

/* 2. 日本四根：绝不能被跳转（这是本站最硬的约束） */
for (const p of FROZEN) {
  const r = await get(p);
  assert(r.status === 200, `frozen ${p} -> ${r.status}`);
  assert(r.location === null, `frozen ${p} must not redirect (Location: ${r.location})`);
  assert(/"hreflang"/.test(r.body) || /hreflang="ja"/.test(r.body), `frozen ${p} carries hreflang`);
  const alts = [...r.body.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)];
  assert(alts.length === 5, `frozen ${p} has 4 langs + x-default (got ${alts.length})`);
  for (const a of alts) {
    const href = a[2].slice(SITE.length);
    assert(FROZEN.includes(href), `frozen ${p} alternate stays in cluster: ${a[2]}`);
  }
}

/* 3. canonical 自指且与请求路径一致 */
const canonOf = (html) => (html.match(/<link rel="canonical" href="([^"]+)"/) || [])[1];
for (const p of ["/", "/jp/", "/en/", "/zh-cn/", "/zh-tw/", "/zh-tw/about/", "/us/", "/us/sources/"]) {
  const r = await get(p);
  assert(canonOf(r.body) === SITE + p, `canonical ${p} -> ${canonOf(r.body)}`);
}

/* 4. 页内链接全部不 404（只看站内绝对路径） */
const seen = new Set();
const toVisit = ["/", "/jp/", "/en/", "/zh-cn/", "/zh-tw/", "/us/", "/uk/", "/fr/"];
const broken = [];
while (toVisit.length) {
  const p = toVisit.shift();
  if (seen.has(p)) continue;
  seen.add(p);
  const r = await get(p);
  if (r.status !== 200) { broken.push(`${p} (${r.status})`); continue; }
  for (const m of r.body.matchAll(/href="(\/[^"#?]*)"/g)) {
    const href = m[1];
    if (href.startsWith("//")) continue;
    if (!seen.has(href) && !toVisit.includes(href)) toVisit.push(href);
  }
}
assert(broken.length === 0, "internal links all 200; broken: " + broken.join(", "));
assert(seen.size > 20, `crawled ${seen.size} internal URLs`);

/* 5. 每个 200 的 HTML 恰好一个 h1，且可索引页不含 noindex */
for (const p of [...seen]) {
  if (!p.endsWith("/")) continue;
  const r = await get(p);
  if (!/text\/html/.test(r.headers.get("content-type") || "")) continue;
  const h1 = (r.body.match(/<h1[\s>]/g) || []).length;
  assert(h1 === 1, `h1 count ${h1} at ${p}`);
  if (!/\/privacy\/$/.test(p)) assert(!/noindex/i.test(r.body), `no noindex at ${p}`);
}

/* 6. sitemap 只列自己前缀下的页，且不含 privacy */
for (const [cc, prefix] of [["jp", FROZEN], ["us", ["/us/"]], ["uk", ["/uk/"]], ["fr", ["/fr/"]]]) {
  const r = await get(`/${cc}/sitemap.xml`);
  const locs = [...r.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert(locs.length >= 2, `${cc} sitemap entries (got ${locs.length})`);
  for (const loc of locs) {
    const p = loc.slice(SITE.length);
    assert(prefix.some((x) => p.startsWith(x)), `${cc} sitemap loc inside own prefix: ${loc}`);
    assert(!/\/privacy\/$/.test(p), `${cc} sitemap has no privacy: ${loc}`);
  }
}

/* 7. 语言切换器不跨国家（日本四根内部互跳，绝不跳到 /us/ 等） */
const jp = await get("/jp/");
const swap = [...jp.body.matchAll(/<a href="(\/[^"]*)"[^>]*>(日本語|English|简体中文|繁體中文)<\/a>/g)].map((m) => m[1]);
assert(swap.length === 4, `jp switcher links ${swap.length}`);
assert(swap.every((h) => FROZEN.includes(h)), "jp switcher stays in the japan cluster: " + swap.join(","));

/* 8. 未知路径 404，且 404 页面 noindex */
const nf = await get("/no-such-page-xyz/");
assert(nf.status === 404, `unknown path -> ${nf.status}`);
assert(/noindex/i.test(nf.body), "404 is noindex");

console.log(`\n${failures === 0 ? "PASS" : "FAIL"} — ${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
