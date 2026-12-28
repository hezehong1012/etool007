/* 本地合并预览：把三个 Worker 的资产合成一个「线上同构」站点。
   路由规则与线上一致：
     - /jp /en /zh-cn /zh-tw 由 jp 单元提供（日本四根，冻结）
     - /us /uk /fr … 由 addr-countries 合并目录提供
     - 其余（/、robots.txt、sitemap*、404）由 hub 提供
   注意：日本四根是四条独立 URL，没有任何 301。
   用法：node scripts/preview.mjs [port]
   仅本地开发用，不部署、不提交到构建产物。 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ADDR = path.join(__dirname, "..");
const COUNTRIES_DIST = path.join(ADDR, "countries", "dist");

const ROOTS = [
  { prefix: "/jp", dir: path.join(ADDR, "jp", "dist", "jp") },
  { prefix: "/en", dir: path.join(ADDR, "jp", "dist", "en") },
  { prefix: "/zh-cn", dir: path.join(ADDR, "jp", "dist", "zh-cn") },
  { prefix: "/zh-tw", dir: path.join(ADDR, "jp", "dist", "zh-tw") },
  { prefix: "/us", dir: path.join(COUNTRIES_DIST, "us") },
  { prefix: "/uk", dir: path.join(COUNTRIES_DIST, "uk") },
  { prefix: "/fr", dir: path.join(COUNTRIES_DIST, "fr") },
  { prefix: "", dir: path.join(ADDR, "hub", "dist") },
];

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

/* 最长前缀优先，等价于 Cloudflare 的路由匹配 */
function resolve(pathname) {
  let best = null;
  for (const r of ROOTS) {
    const hit = pathname === r.prefix || pathname.startsWith(r.prefix + "/");
    if (hit && (!best || r.prefix.length > best.prefix.length)) best = r;
  }
  if (!best) return null;

  const rel = pathname.slice(best.prefix.length).replace(/^\//, "");
  const candidates = rel === ""
    ? [path.join(best.dir, "index.html")]
    : [
      path.join(best.dir, rel),
      path.join(best.dir, rel, "index.html"),
      path.join(best.dir, rel.replace(/\/$/, ""), "index.html"),
    ];
  for (const c of candidates) {
    try {
      if (fs.statSync(c).isFile()) return { file: c, root: best };
    } catch { /* 下一个候选 */ }
  }
  return { file: null, root: best };
}

function notFoundHtml(root) {
  const own = path.join(root.dir, "404.html");
  const hub = path.join(ADDR, "hub", "dist", "404.html");
  return fs.readFileSync(fs.existsSync(own) ? own : hub);
}

const port = Number(process.argv[2] || 8801);

const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  const hit = resolve(url.pathname);

  if (!hit) {
    res.writeHead(404, { "content-type": "text/html; charset=utf-8" });
    res.end(notFoundHtml({ dir: path.join(ADDR, "hub", "dist") }));
    return;
  }
  if (!hit.file) {
    res.writeHead(404, { "content-type": "text/html; charset=utf-8" });
    res.end(notFoundHtml(hit.root));
    return;
  }
  res.writeHead(200, { "content-type": MIME[path.extname(hit.file)] || "application/octet-stream" });
  res.end(fs.readFileSync(hit.file));
});

server.listen(port, () => {
  console.log(`preview: http://localhost:${port}`);
});
