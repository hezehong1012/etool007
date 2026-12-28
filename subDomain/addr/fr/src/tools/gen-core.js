/* gen-core.js —— 法国地址生成的纯逻辑（不依赖 DOM）。
 * 构建期（build.mjs）与浏览器（address-gen.js）共用，保证首屏样片与点击结果同源。
 *
 * 数据行（data/build/addr/{dept}.json 的 rows）是数组：
 * [0]code postal [1]ville [2]code INSEE [3]fichier La Poste 中的物理行号
 */

export const IDX = { cp: 0, city: 1, insee: 2, line: 3 };

/* 可复现随机数（与日本 / 美国单元同一算法） */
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

/* ARCEP（décision n° 2018-0881, § 2.5.12）为影视作品预留的号段：
   01 99 00 xx xx、02 61 91 xx xx、03 53 01 xx xx、04 65 71 xx xx、05 36 49 xx xx、06 39 98 xx xx。
   这些号码不会被分配给真实用户，也不能被叫通。 */
const FICTION_ROOTS = ["01 99 00", "02 61 91", "03 53 01", "04 65 71", "05 36 49", "06 39 98"];
const EMAIL_DOMAINS = ["example.com", "example.net", "example.org"];

/* 生成一条法国地址。chunk: 省份分片 {dept, n, rows}；assets: {names, streets} */
export function generateOne(rng, chunk, assets, opts) {
  const row = pick(rng, chunk.rows);
  const cp = row[IDX.cp];
  const city = row[IDX.city];

  const number = intBetween(rng, 1, 199);
  const bis = rng() < 0.06 ? " bis" : "";
  const type = pick(rng, assets.streets.types);
  const name = pick(rng, assets.streets.names);
  const streetLine = number + bis + " " + type + " " + name;

  let unit = "";
  if (opts.withUnit) {
    const pfx = pick(rng, assets.streets.unitPrefixes);
    unit = pfx === "Bât." ? "Bât. " + pick(rng, ["A", "B", "C", "D"]) : "Apt " + intBetween(rng, 1, 42);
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
    const root = pick(rng, FICTION_ROOTS);
    const a = String(intBetween(rng, 0, 99)).padStart(2, "0");
    const b = String(intBetween(rng, 0, 99)).padStart(2, "0");
    phone = root + " " + a + " " + b;
  }

  let email = null;
  if (opts.withEmail && person) {
    const slug = (person.first + "." + person.last)
      .toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z]+/g, ".");
    email = slug + intBetween(rng, 1, 99) + "@" + pick(rng, EMAIL_DOMAINS);
  }

  const cityLine = cp + " " + city;

  /* 法国邮寄格式：从具体到概括，国家行在最后 */
  const addrLines = [];
  if (person) addrLines.push(person.full);
  addrLines.push(streetLine);
  if (unit) addrLines.push(unit);
  addrLines.push(cityLine);
  addrLines.push("France");

  const oneLine = streetLine + (unit ? ", " + unit : "") + ", " + cityLine;

  const contactLines = [];
  if (phone) contactLines.push(phone);
  if (email) contactLines.push(email);

  return {
    cp, city, insee: row[IDX.insee],
    dept: chunk.dept,
    streetLine, unit, person, phone, email,
    addrLines, oneLine, contactLines,
    sourceLine: row[IDX.line],
    sourceFile: "laposte",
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
    complement: a.unit || null,
    code_postal: a.cp,
    ville: a.city,
    code_insee: a.insee,
    departement: a.dept,
    one_line: a.oneLine,
    phone: a.phone,
    email: a.email,
    source: { fichier: "laposte-hexasmal.csv", ligne: a.sourceLine },
  })), null, 2);
}
