/* hub 回归测试（Node，无依赖）。
   覆盖：根页面结构、robots/sitemap-index、IndexNow key、GSC 验证文件，
   以及 worker 的纯 pass-through 行为（直接 import worker 并调用 fetch）。
   注：/en/ /zh-cn/ /zh-tw/ 是日本工具的另外三种语言界面，已冻结，不再有 301。 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { SITE, COUNTRIES, SITEMAPS } from "../src/countries.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const DIST = path.join(ROOT, "dist");

let failures = 0;
let passes = 0;
function assert(cond, msg) {
  if (cond) { passes++; }
  else { failures++; console.error("FAIL:", msg); }
}

const readText = (p) => fs.readFileSync(p, "utf8");
const exists = (p) => fs.existsSync(p);

/* 1. 根页面结构 */
const html = readText(path.join(DIST, "index.html"));
assert(/<title>[^<]+<\/title>/.test(html), "index has title");
assert((html.match(/<h1[\s>]/g) || []).length === 1, "index has exactly one h1");
assert(/<link rel="canonical" href="https:\/\/addr\.etool007\.com\/">/.test(html), "index self canonical");
assert(!/noindex/i.test(html), "index is indexable");
assert(/<meta name="description" content="[^"]{60,}"/.test(html), "index has description");
for (const c of COUNTRIES) {
  assert(html.indexOf('href="' + c.path + '"') >= 0, "index links to " + c.path);
}
assert(/\/jp\/zh-cn\//.test(html) || html.indexOf("/jp/") >= 0, "index mentions jp paths");

/* 2. 根级文件 */
const robots = readText(path.join(DIST, "robots.txt"));
assert(/User-agent: \*/.test(robots), "robots has UA");
assert(/Allow: \//.test(robots) && !/Disallow/.test(robots), "robots allows all");
assert(robots.indexOf("Sitemap: " + SITE + "/sitemap-index.xml") >= 0, "robots points to sitemap index");
assert(!/noindex/.test(robots), "robots has no noindex directive");

const index = readText(path.join(DIST, "sitemap-index.xml"));
assert(index.indexOf("<sitemapindex") >= 0, "sitemap-index root element");
for (const loc of [`${SITE}/sitemap.xml`, ...SITEMAPS]) {
  assert(index.indexOf("<loc>" + loc + "</loc>") >= 0, "sitemap-index lists " + loc);
}
for (const c of COUNTRIES) {
  assert(index.indexOf(c.path + "sitemap.xml") >= 0, "sitemap-index covers " + c.code);
}

const own = readText(path.join(DIST, "sitemap.xml"));
assert((own.match(/<loc>/g) || []).length === 1, "root sitemap lists only the hub page");
assert(own.indexOf("<loc>" + SITE + "/</loc>") >= 0, "root sitemap holds the root URL");

/* 3. IndexNow key：文件名即内容，且是 32 位十六进制 */
const key = readText(path.join(ROOT, ".indexnow-key")).trim();
assert(/^[0-9a-f]{32}$/.test(key), "indexnow key format " + key);
assert(exists(path.join(DIST, key + ".txt")), "key file exists at root");
assert(readText(path.join(DIST, key + ".txt")).trim() === key, "key file content equals name");

/* 4. Search Console 验证文件（URL 前缀资产必须放在根） */
const gscFiles = fs.readdirSync(DIST).filter((n) => /^google[0-9a-z]+\.html$/.test(n));
assert(gscFiles.length >= 1, "gsc verification file copied to root");
if (gscFiles.length) {
  const body = readText(path.join(DIST, gscFiles[0])).trim();
  assert(body === "google-site-verification: " + gscFiles[0], "gsc file body matches filename");
}

/* 5. 静态资源与 404 */
assert(exists(path.join(DIST, "style.css")), "style.css at root");
assert(exists(path.join(DIST, "_worker.js")), "_worker.js emitted");
const nf = readText(path.join(DIST, "404.html"));
assert(/noindex/.test(nf), "404 is noindex");
assert((nf.match(/<h1[\s>]/g) || []).length === 1, "404 has exactly one h1");

/* 6. worker 是纯 pass-through（/en/ /zh-cn/ /zh-tw/ 属日本，已删除 301） */
const workerMod = await import(pathToFileURL(path.join(ROOT, "src", "worker.js")).href);
const worker = workerMod.default;
const fakeEnv = {
  ASSETS: {
    fetch: (req) => new Response("asset:" + new URL(req.url).pathname, { status: 200 }),
  },
};

async function hit(p) {
  const res = await worker.fetch(new Request("https://addr.etool007.com" + p), fakeEnv);
  return { status: res.status, location: res.headers.get("Location"), body: await res.text() };
}

for (const p of ["/", "/robots.txt", "/jp/", "/en/", "/en/sources/", "/zh-cn/", "/zh-tw/about/", "/us/", "/us/sources/"]) {
  const r = await hit(p);
  assert(r.status === 200, "no redirect for " + p + " (got " + r.status + ")");
  assert(r.location === null, "no Location header for " + p + " (" + r.location + ")");
  assert(r.body.startsWith("asset:"), "passed through to assets: " + p);
}

/* 查询串原样传递 */
const q = await hit("/en/?a=1");
assert(q.status === 200 && q.body === "asset:/en/", "query string passed through -> " + q.body);

/* 7. hub 不得包含国家页面（各自单元负责） */
for (const c of COUNTRIES) {
  assert(!exists(path.join(DIST, c.code)), "hub dist must not contain /" + c.code);
}

console.log(`\n${failures === 0 ? "PASS" : "FAIL"} — ${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
