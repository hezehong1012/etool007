/* gen-core.js —— 英国地址生成的纯逻辑（不依赖 DOM）。
 * 构建期（build.mjs）与浏览器（address-gen.js）共用。
 *
 * 数据行（data/build/addr/{area}.json 的 rows）是数组：
 * [0]postcode [1]town [2]LAD 代码 [3]BUA 代码 [4]ONSPD 中的物理行号
 */

export const IDX = { postcode: 0, town: 1, lad: 2, bua: 3, line: 4 };

export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

function intBetween(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/* Ofcom 为电视与广播剧保留的号段：07700 900000–900999，不会分配给真实用户 */
const DRAMA_PREFIX = "07700 900";
const EMAIL_DOMAINS = ["example.com", "example.net", "example.org"];

/* 生成一条英国地址。chunk: 邮编区分片 {area, n, rows}；assets: {names, streets} */
export function generateOne(rng, chunk, assets, opts) {
  const row = pick(rng, chunk.rows);

  const number = intBetween(rng, 1, 249);
  const letter = rng() < 0.08 ? pick(rng, ["A", "B", "C"]) : "";
  const name = pick(rng, assets.streets.names);
  const type = pick(rng, assets.streets.types);
  const streetLine = number + letter + " " + name + " " + type;

  let unit = "";
  if (opts.withUnit) {
    const pfx = pick(rng, assets.streets.unitPrefixes);
    const num = intBetween(rng, 1, 36);
    unit = pfx === "Unit" ? "Unit " + num : pfx + " " + num + (rng() < 0.3 ? pick(rng, ["A", "B", "C"]) : "");
  }

  let person = null;
  let gender = opts.gender;
  if (gender === "random") gender = rng() < 0.5 ? "male" : "female";
  if (opts.withName) {
    const first = pick(rng, gender === "male" ? assets.names.male : assets.names.female);
    const last = pick(rng, assets.names.surnames);
    person = { gender, first, last, full: first + " " + last };
  }

  let phone = null;
  if (opts.withPhone) {
    const tail = String(intBetween(rng, 0, 999)).padStart(3, "0");
    phone = DRAMA_PREFIX + tail;
  }

  let email = null;
  if (opts.withEmail && person) {
    const slug = (person.first + "." + person.last).toLowerCase().replace(/[^a-z]+/g, ".");
    email = slug + intBetween(rng, 1, 99) + "@" + pick(rng, EMAIL_DOMAINS);
  }

  const postcode = row[IDX.postcode];
  const town = row[IDX.town];

  /* 英式邮寄格式：门牌与街名 → 城镇 → 邮编 → 国家（国际邮寄时才需要） */
  const addrLines = [];
  if (person) addrLines.push(person.full);
  addrLines.push(streetLine);
  if (unit) addrLines.push(unit);
  addrLines.push(town);
  addrLines.push(postcode);
  addrLines.push("United Kingdom");

  const oneLine = streetLine + (unit ? ", " + unit : "") + ", " + town + ", " + postcode;

  const contactLines = [];
  if (phone) contactLines.push(phone);
  if (email) contactLines.push(email);

  return {
    postcode, town,
    lad: row[IDX.lad], bua: row[IDX.bua],
    area: chunk.area,
    streetLine, unit, person, phone, email,
    addrLines, oneLine, contactLines,
    sourceLine: row[IDX.line],
    sourceFile: "onspd",
  };
}

export function generateMany(rng, chunk, assets, opts, count) {
  const out = [];
  for (let i = 0; i < count; i++) out.push(generateOne(rng, chunk, assets, opts));
  return out;
}

export function toPlainText(list) {
  return list.map((a, i) => {
    const lines = a.addrLines.slice();
    if (a.contactLines.length) lines.push(a.contactLines.join(" / "));
    return "--- " + (i + 1) + " ---\n" + lines.join("\n");
  }).join("\n\n");
}

export function toExportJSON(list) {
  return JSON.stringify(list.map((a) => ({
    name: a.person ? a.person.full : null,
    street: a.streetLine,
    flat: a.unit || null,
    town: a.town,
    postcode: a.postcode,
    lad_code: a.lad,
    bua_code: a.bua || null,
    one_line: a.oneLine,
    phone: a.phone,
    email: a.email,
    source: { file: "ONSPD_AUG_2026_UK.csv", line: a.sourceLine },
  })), null, 2);
}
