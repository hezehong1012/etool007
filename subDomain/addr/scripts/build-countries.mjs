/* 合并构建：把各国单元的 dist/{cc}/ 拼成 addr-countries 一个 Worker 的资产目录。

   规则（缺一条就中止，不允许「后写覆盖」）：
     1) 每个国家的输出必须已经带 /{cc}/ 前缀（各单元 build.mjs 保证）；
     2) 同一相对路径不得被两个国家写入；
     3) 合并结果必须是「只有国家目录」：不得出现日本簇的四个根，
        不得出现根级文件（robots.txt / sitemap-index.xml / IndexNow key / GSC 验证文件）。

   用法：node scripts/build-countries.mjs */
import fs from "node:fs";
import path from "node:path";
import {
  COUNTRIES, FORBIDDEN_ROOTS, FORBIDDEN_FILES, OUT_DIR,
} from "../countries/src/countries.mjs";

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

function listFiles(dir) {
  const files = [];
  const stack = [["", dir]];
  while (stack.length) {
    const [rel, abs] = stack.pop();
    for (const e of fs.readdirSync(abs, { withFileTypes: true })) {
      const r = rel ? rel + "/" + e.name : e.name;
      if (e.isDirectory()) stack.push([r, path.join(abs, e.name)]);
      else files.push(r);
    }
  }
  return files;
}

function fail(msg) {
  console.error("ABORT:", msg);
  process.exit(1);
}

/* 1. 源目录存在性 */
for (const c of COUNTRIES) {
  if (!fs.existsSync(c.src)) fail(`missing build output for ${c.code}: ${c.src} (run its build.mjs first)`);
}

/* 2. 清空并逐个拷贝，路径冲突即中止 */
fs.rmSync(OUT_DIR, { recursive: true, force: true });
ensureDir(OUT_DIR);

const owner = new Map();
let totalFiles = 0;
let totalBytes = 0;

for (const c of COUNTRIES) {
  if (FORBIDDEN_ROOTS.includes(c.code)) fail(`country code ${c.code} collides with a frozen japan root`);
  /* 源目录本身已经是 dist/{cc}/，所以目的地 = {cc} + 源内相对路径 */
  for (const rel of listFiles(c.src)) {
    if (rel === c.code || rel.startsWith(c.code + "/")) {
      fail(`${c.code} output is already /${c.code}/ prefixed inside its dist (would double-prefix): ${rel}`);
    }
    const target = c.code + "/" + rel;
    if (owner.has(target)) fail(`path collision on ${target}: ${owner.get(target)} vs ${c.code}`);
    owner.set(target, c.code);
    const from = path.join(c.src, rel);
    const to = path.join(OUT_DIR, target);
    ensureDir(path.dirname(to));
    fs.copyFileSync(from, to);
    totalFiles++;
    totalBytes += fs.statSync(from).size;
  }
}

/* 3. 合并结果的形状断言 */
const rootEntries = fs.readdirSync(OUT_DIR, { withFileTypes: true });
for (const e of rootEntries) {
  if (!e.isDirectory()) fail(`root file ${e.name} must belong to hub, not addr-countries`);
  if (FORBIDDEN_ROOTS.includes(e.name)) fail(`frozen japan root /${e.name}/ must not appear in countries dist`);
  if (!COUNTRIES.some((c) => c.code === e.name)) fail(`unexpected directory /${e.name}/ in countries dist`);
}
for (const f of FORBIDDEN_FILES) {
  if (fs.existsSync(path.join(OUT_DIR, f))) fail(`${f} must belong to hub`);
}

const all = listFiles(OUT_DIR);
if (all.some((r) => /^[0-9a-f]{32}\.txt$/.test(r))) fail("IndexNow key file must belong to hub");
if (all.some((r) => /^google[0-9a-z]+\.html$/.test(r))) fail("GSC verification file must belong to hub");

/* 4. 每国必须具备的最小页面集 */
for (const c of COUNTRIES) {
  for (const rel of ["index.html", "sources/index.html", "sitemap.xml", "style.css", "tools/address-gen.js"]) {
    if (!fs.existsSync(path.join(OUT_DIR, c.code, rel))) fail(`${c.code} missing ${c.code}/${rel}`);
  }
}

console.log(
  `merged ${COUNTRIES.length} countries (${COUNTRIES.map((c) => c.code).join(", ")}) ->`,
  OUT_DIR,
  `| ${totalFiles} files, ${(totalBytes / 1024 / 1024).toFixed(1)} MB`,
);
