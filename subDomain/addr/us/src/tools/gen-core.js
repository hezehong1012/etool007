/* gen-core.js —— 美国地址生成的纯逻辑（不依赖 DOM）。
 * 构建时（build.mjs）与浏览器（address-gen.js）共用同一份逻辑，
 * 保证初始 HTML 里的样例与点击生成的结果完全同源。
 *
 * 数据行（data/build/addr/*.json 的 rows）是数组：
 * [0]ZIP5 [1]市名 [2]州缩写 [3]县名 [4]place 关系表行号 [5]county 关系表行号
 * 行号 0 表示该 ZIP 不落在任何 place 内、市名退化为县名。
 */

export const IDX = {
  zip: 0, city: 1, state: 2, county: 3, placeLine: 4, countyLine: 5,
};

/* 可复现随机数（与日本单元同一算法，构建期固定种子 → 结果确定） */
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

/* 虚构号段：555-0100 ～ 555-0199（北美保留给影视与测试，不对应真实线路） */
const FICTIONAL_EXCHANGE = "555";
const EMAIL_DOMAINS = ["example.com", "example.net", "example.org"];
const DIRECTIONAL = ["N", "S", "E", "W"];

/* 生成一条美国地址。chunk: 州分片 {n, rows}；assets: {names, streets, stateNames} */
export function generateOne(rng, chunk, assets, opts) {
  const row = pick(rng, chunk.rows);
  const abbr = row[IDX.state];

  const number = intBetween(rng, 100, 9899);
  const dir = rng() < 0.35 ? pick(rng, DIRECTIONAL) + " " : "";
  const street = pick(rng, assets.streets.streets);
  const type = pick(rng, assets.streets.types);
  const streetLine = number + " " + dir + street + " " + type;

  let unit = "";
  if (opts.withUnit) {
    const pfx = pick(rng, assets.streets.unitPrefixes);
    if (pfx === "Ste") {
      unit = "Ste " + intBetween(rng, 100, 980);
    } else {
      const letter = rng() < 0.45 ? String.fromCharCode(65 + intBetween(rng, 0, 7)) : "";
      unit = pfx + " " + intBetween(rng, 1, 24) + letter;
    }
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
    const codes = (assets.streets.stateAreaCodes || {})[abbr] || ["202"];
    const area = pick(rng, codes);
    const line = "01" + String(intBetween(rng, 0, 99)).padStart(2, "0");
    phone = "(" + area + ") " + FICTIONAL_EXCHANGE + "-" + line;
  }

  let email = null;
  if (opts.withEmail && person) {
    const n = intBetween(rng, 1, 999);
    email = (person.first + "." + person.last + n).toLowerCase() +
      "@" + pick(rng, EMAIL_DOMAINS);
  }

  const cityStateZip = row[IDX.city] + ", " + abbr + " " + row[IDX.zip];
  const streetFull = unit ? streetLine + " " + unit : streetLine;

  /* 邮寄格式（大→小的国家行放在最后） */
  const addrLines = [];
  if (person) addrLines.push(person.full);
  addrLines.push(streetFull);
  addrLines.push(cityStateZip);
  addrLines.push("United States");

  /* 单行格式：便于 CSV 列与 API 载荷 */
  const oneLine = streetFull + ", " + cityStateZip;

  const contactLines = [];
  if (phone) contactLines.push(phone);
  if (email) contactLines.push(email);

  /* 可回溯行号：市名来自 place 关系表；市名退化为县名时，出处换成 county 关系表 */
  const fromPlace = row[IDX.placeLine] > 0;

  return {
    zip: row[IDX.zip],
    city: row[IDX.city],
    state: abbr,
    stateName: (assets.stateNames || {})[abbr] || abbr,
    county: row[IDX.county],
    streetLine, unit, streetFull,
    person, phone, email,
    addrLines, oneLine, contactLines,
    sourceLine: fromPlace ? row[IDX.placeLine] : row[IDX.countyLine],
    sourceFile: fromPlace ? "place" : "county",
    sourceCountyLine: row[IDX.countyLine],
  };
}

export function generateMany(rng, chunk, assets, opts, count) {
  const out = [];
  for (let i = 0; i < count; i++) out.push(generateOne(rng, chunk, assets, opts));
  return out;
}

/* 纯文本（复制用）：地址块 + 联系方式 */
export function toPlainText(list) {
  return list.map((a, i) => {
    const lines = a.addrLines.slice();
    if (a.contactLines.length) lines.push(a.contactLines.join(" / "));
    return "--- " + (i + 1) + " ---\n" + lines.join("\n");
  }).join("\n\n");
}

/* JSON 导出 */
export function toExportJSON(list) {
  return JSON.stringify(list.map((a) => ({
    name: a.person ? a.person.full : null,
    street: a.streetFull,
    city: a.city,
    state: a.state,
    zip: a.zip,
    county: a.county,
    one_line: a.oneLine,
    phone: a.phone,
    email: a.email,
    source: {
      place_rel_line: a.sourceFile === "place" ? a.sourceLine : null,
      county_rel_line: a.sourceCountyLine,
    },
  })), null, 2);
}
