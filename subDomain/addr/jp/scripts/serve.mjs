import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dist = path.join(root, "dist");
const types = {
  ".html": "text/html", ".css": "text/css", ".js": "text/javascript",
  ".json": "application/json", ".xml": "application/xml", ".txt": "text/plain",
};

http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split("?")[0]);
  let fp = path.join(dist, u);
  if (u === "/" || fs.existsSync(fp) && fs.statSync(fp).isDirectory()) {
    fp = path.join(fp, "index.html");
  }
  fs.readFile(fp, (e, d) => {
    if (e) { res.writeHead(404); res.end("404"); return; }
    res.writeHead(200, { "Content-Type": (types[path.extname(fp)] || "application/octet-stream") + ";charset=utf-8" });
    res.end(d);
  });
}).listen(8799, () => console.log("serving on 8799"));
