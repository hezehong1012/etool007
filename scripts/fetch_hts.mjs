/* 抓取 USITC HTS 全量数据（每章一份原始 JSON，原样落盘，便于按 sha256 复核）。

   背景：hts.usitc.gov 的 REST 接口对缺少浏览器标识的请求返回 403，带 UA + Referer 后可正常取数。
   取数单位是“章”(chapter)：from=CC01&to=CC99，返回该章全部 HTS 记录（含 indent 层级）。

   用法：node scripts/fetch_hts.mjs [--force]
   输出：data/raw/hts/chapter-XX.json、data/raw/hts/currentRelease.json、data/raw/hts/_meta.json
*/
import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "data", "raw", "hts");
const BASE = "https://hts.usitc.gov/reststop";
const FORCE = process.argv.includes("--force");
const HEADERS = {
  "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36",
  accept: "*/*",
  referer: "https://hts.usitc.gov/",
};

mkdirSync(OUT, { recursive: true });

const sha = (buf) => createHash("sha256").update(buf).digest("hex");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url, tries = 4) {
  let last;
  for (let i = 1; i <= tries; i++) {
    try {
      const r = await fetch(url, { headers: HEADERS });
      if (r.status === 200) return Buffer.from(await r.arrayBuffer());
      last = new Error("HTTP " + r.status);
    } catch (e) {
      last = e;
    }
    await sleep(800 * i);
  }
  throw last;
}

const releaseBuf = await get(`${BASE}/currentRelease`);
writeFileSync(join(OUT, "currentRelease.json"), releaseBuf);
const release = JSON.parse(releaseBuf.toString("utf8"));
console.log(`release: ${release.name} (${release.description})`);

const meta = { release, fetched_at: new Date().toISOString(), chapters: [] };
let totalRecords = 0;

for (let c = 1; c <= 99; c++) {
  const cc = String(c).padStart(2, "0");
  const file = join(OUT, `chapter-${cc}.json`);
  const url = `${BASE}/exportList?from=${cc}01&to=${cc}99&format=JSON&styles=true`;
  let buf;
  if (!FORCE && existsSync(file)) {
    buf = readFileSync(file);
  } else {
    try {
      buf = await get(url);
    } catch (e) {
      console.log(`chapter ${cc}: FAILED ${e.message}`);
      meta.chapters.push({ chapter: cc, url, error: String(e.message) });
      continue;
    }
    writeFileSync(file, buf);
    await sleep(250);
  }
  let rows = null;
  try {
    const arr = JSON.parse(buf.toString("utf8"));
    rows = Array.isArray(arr) ? arr.length : null;
  } catch {
    rows = null;
  }
  totalRecords += rows || 0;
  meta.chapters.push({ chapter: cc, url, bytes: buf.length, sha256: sha(buf), records: rows });
  console.log(`chapter ${cc}: ${buf.length}B ${rows} records`);
}

writeFileSync(join(OUT, "_meta.json"), JSON.stringify(meta, null, 1));
console.log(`done: ${meta.chapters.length} chapters, ${totalRecords} records`);
