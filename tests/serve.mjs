/* 本地预览：node tests/serve.mjs [port]
   - 与生产一致（wrangler html_handling = drop-trailing-slash）：
     /foo 读 dist/foo/index.html；/foo/ 207 跳到 /foo，不产出两条 URL
*/
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { join, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const DIST = join(dirname(dirname(fileURLToPath(import.meta.url))), "dist");
const PORT = Number(process.argv[2] || 8080);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};

const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const path = decodeURIComponent(url.pathname);
  /* 生产用无斜杠 URL：/foo/ 一律临时跳到 /foo */
  if (path.length > 1 && path.endsWith("/")) {
    res.writeHead(307, { location: path.replace(/\/+$/, "") + url.search });
    res.end();
    return;
  }
  let file = join(DIST, path);
  try {
    const s = await stat(file);
    if (s.isDirectory()) file = join(file, "index.html");
  } catch {
    if (!extname(path)) file = join(DIST, path + ".html");
  }
  try {
    const body = await readFile(file);
    res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream" });
    res.end(body);
  } catch {
    try {
      const body = await readFile(join(DIST, "404.html"));
      res.writeHead(404, { "content-type": "text/html; charset=utf-8" });
      res.end(body);
    } catch {
      res.writeHead(404).end("not found");
    }
  }
});

server.listen(PORT, () => console.log(`preview: http://localhost:${PORT}/`));
