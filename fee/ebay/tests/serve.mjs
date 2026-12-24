/* Local preview with the same URL behaviour as the Cloudflare assets binding:
   drop-trailing-slash (a request for /fee/ebay/ redirects to /fee/ebay),
   directory index served for the clean path, 404.html for everything else.
   node tests/serve.mjs [port]
*/
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..", "dist");
const PORT = Number(process.argv[2] || 8099);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
};

const exists = async (p) => {
  try {
    return (await stat(p)).isFile();
  } catch {
    return false;
  }
};

createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const path = decodeURIComponent(url.pathname);

  if (path.length > 1 && path.endsWith("/")) {
    const clean = path.replace(/\/+$/, "") || "/";
    res.writeHead(301, { location: clean + url.search });
    return res.end();
  }

  const safe = normalize(path).replace(/^(\.\.[/\\])+/, "");
  let file = join(ROOT, safe);

  if (path === "/" || (await stat(file).then((s) => s.isDirectory()).catch(() => false))) {
    file = join(file, "index.html");
  }

  if (!(await exists(file))) {
    const body = await readFile(join(ROOT, "404.html")).catch(() => "404");
    res.writeHead(404, { "content-type": TYPES[".html"] });
    return res.end(body);
  }

  const body = await readFile(file);
  res.writeHead(200, {
    "content-type": TYPES[extname(file)] || "application/octet-stream",
    "cache-control": "no-store",
  });
  res.end(body);
}).listen(PORT, () => {
  console.log(`preview at http://localhost:${PORT}/fee/ebay  (this unit serves one page)`);
});
