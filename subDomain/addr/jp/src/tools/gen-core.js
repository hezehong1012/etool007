/* gen-core.js —— 日本住所生成の純粋ロジック（DOM 非依存）。
 * ビルド時（build.mjs）とブラウザ（address-gen.js）の両方から使い、
 * 初期 HTML に埋めるサンプルと実行時生成が常に同じロジックになるようにする。
 *
 * データ行（data/build/addr/*.json の rows）は配列：
 * [0]郵便番号7桁 [1]市区町村(漢字) [2]町名(漢字) [3]市区町村(カナ)
 * [4]町名(カナ) [5]市区町村(ローマ字) [6]町名(ローマ字) [7]公式ファイル行番号
 */

/* 行インデックス定数 */
export const IDX = {
  postal: 0, cityKj: 1, townKj: 2, cityKn: 3, townKn: 4,
  cityRm: 5, townRm: 6, line: 7,
};

/* 再現可能な乱数（mulberry32）。ビルド時は固定シードで決定論的に、
   ブラウザ実行時は crypto 由来のシードを渡す。 */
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

/* 建物名の素材（カタカナ＋和名）。組み合わせで多様な集合住宅名を作る。 */
const BUILDING_A = [
  "グリーン", "サンシャイン", "パーク", "ロイヤル", "ガーデン", "ヒルズ",
  "スカイ", "フォレスト", "アーバン", "ウィング", "ステージ", "リバーサイド",
  "セントラル", "ライオンズ", "メープル", "チェリー",
];
const BUILDING_B = [
  "ハイツ", "コーポ", "マンション", "レジデンス", "メゾン", "ヴィラ", "パレス",
];
const BUILDING_RM = {
  グリーン: "Green", サンシャイン: "Sunshine", パーク: "Park", ロイヤル: "Royal",
  ガーデン: "Garden", ヒルズ: "Hills", スカイ: "Sky", フォレスト: "Forest",
  アーバン: "Urban", ウィング: "Wing", ステージ: "Stage", リバーサイド: "Riverside",
  セントラル: "Central", ライオンズ: "Lions", メープル: "Maple", チェリー: "Cherry",
  ハイツ: "Heights", コーポ: "Copo", マンション: "Mansion", レジデンス: "Residence",
  メゾン: "Maison", ヴィラ: "Villa", パレス: "Palace",
};

const EMAIL_DOMAINS = ["example.com", "example.net", "example.org", "test.jp"];
const MOBILE_PREFIX = ["090", "080", "070"];

/* 町名そのものが建物・ランドマークで、丁目番地を付けると不自然になる行を検出。
   例：丸の内ＪＰタワー、赤坂ミッドタウン・タワー、霞が関ビル、六本木ヒルズ。 */
const BUILDING_TOWN_RE =
  /タワー|ビル|ヒルズ|マンション|ハイツ|レジデンス|スクエア|プラザ|モール|アリーナ|ホテル|ミッドタウン/;

function cap(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

/* 郵便番号を NNN-NNNN 形式に */
function fmtPostal(p) {
  return p.slice(0, 3) + "-" + p.slice(3);
}

/* 電話番号を国際形式(+81)に変換：090-1234-5678 -> +81 90 1234 5678 */
function phoneIntl(phone) {
  const digits = phone.replace(/-/g, "").slice(1);
  return "+81 " + digits.replace(/(\d{2})(\d{4})(\d{4})/, "$1 $2 $3");
}

/* 1 件の住所を生成して構造化オブジェクトを返す。
   chunk: 都道府県データ {pref,kana,rome,rows}
   names: names.json
   opts: {gender, withName, withPhone, withEmail, withBuilding, withRomaji} */
export function generateOne(rng, chunk, names, opts) {
  const row = pick(rng, chunk.rows);
  const townKj = row[IDX.townKj] || "";
  const hasChome = townKj.indexOf("丁目") >= 0;
  const isBuildingTown = BUILDING_TOWN_RE.test(townKj);

  let chome, ban, go, compact = "", full = "";
  if (!isBuildingTown) {
    ban = intBetween(rng, 1, 28);
    go = intBetween(rng, 1, 18);
    if (hasChome) {
      compact = ban + "-" + go;
      full = ban + "番" + go + "号";
    } else {
      chome = intBetween(rng, 1, 8);
      compact = chome + "-" + ban + "-" + go;
      full = chome + "丁目" + ban + "番" + go + "号";
    }
  }

  /* 氏名 */
  let person = null;
  let gender = opts.gender;
  if (gender === "random") gender = rng() < 0.5 ? "male" : "female";
  if (opts.withName) {
    const surname = pick(rng, names.surnames);
    const given = pick(rng, names[gender === "male" ? "male" : "female"]);
    person = {
      gender,
      surname: surname.k, given: given.k,
      surnameH: surname.h, givenH: given.h,
      surnameR: surname.r, givenR: given.r,
      jp: surname.k + " " + given.k,
      rm: cap(given.r) + " " + cap(surname.r),
    };
  }

  /* 建物名・部屋番号（町名自体が建物の行は二重になるため付けない） */
  let building = null;
  if (opts.withBuilding && !isBuildingTown) {
    const a = pick(rng, BUILDING_A);
    const b = pick(rng, BUILDING_B);
    const floor = intBetween(rng, 1, 12);
    const room = intBetween(rng, 1, 12);
    const roomNo = floor * 100 + room;
    building = {
      jp: a + b + " " + roomNo + "号室",
      rm: BUILDING_RM[a] + " " + BUILDING_RM[b] + " Room " + roomNo,
    };
  }

  /* 電話番号（携帯） */
  let phone = null;
  if (opts.withPhone) {
    const pfx = pick(rng, MOBILE_PREFIX);
    const d1 = String(intBetween(rng, 1000, 9999));
    const d2 = String(intBetween(rng, 1000, 9999));
    phone = pfx + "-" + d1 + "-" + d2;
  }

  /* メールアドレス（example 系の安全ドメイン） */
  let email = null;
  if (opts.withEmail && person) {
    const num = intBetween(rng, 1, 999);
    email = person.givenR + "." + person.surnameR + num + "@" + pick(rng, EMAIL_DOMAINS);
  }

  const postalFmt = fmtPostal(row[IDX.postal]);
  const geoLine = chunk.pref + row[IDX.cityKj] + townKj + compact;

  /* 日本語形式（大→小）の表示行 */
  const jpLines = ["〒" + postalFmt, geoLine];
  if (building) jpLines.push(building.jp);
  if (person) jpLines.push(person.jp);
  if (phone) jpLines.push(phone);
  if (email) jpLines.push(email);

  /* 英語形式（小→大）の表示行 */
  const rmLines = [];
  if (person) rmLines.push(person.rm);
  if (building) rmLines.push(building.rm);
  const townRm = row[IDX.townRm];
  const enStreet = [compact, townRm ? cap(townRm) : ""].filter(Boolean).join(" ");
  if (enStreet) rmLines.push(enStreet);
  if (row[IDX.cityRm]) rmLines.push(cap(row[IDX.cityRm]));
  rmLines.push(cap(chunk.rome) + " " + postalFmt);
  rmLines.push("Japan");
  if (phone) rmLines.push(phoneIntl(phone));
  if (email) rmLines.push(email);

  return {
    postal: postalFmt,
    pref: chunk.pref, prefKana: chunk.kana, prefRome: chunk.rome,
    cityKj: row[IDX.cityKj], townKj, numberFull: full, numberCompact: compact,
    person, building, phone, email,
    jpLines, rmLines,
    sourceLine: row[IDX.line],
    sourcePostal: row[IDX.postal],
  };
}

/* 指定件数をまとめて生成 */
export function generateMany(rng, chunk, names, opts, count) {
  const out = [];
  for (let i = 0; i < count; i++) out.push(generateOne(rng, chunk, names, opts));
  return out;
}

/* プレーンテキスト（コピー用） */
export function toPlainText(list) {
  return list.map((a, i) =>
    "--- " + (i + 1) + " ---\n" + a.jpLines.join("\n")
  ).join("\n\n");
}

/* JSON ダウンロード用（表示行を含む） */
export function toExportJSON(list) {
  return JSON.stringify(list.map((a) => ({
    postal: a.postal,
    prefecture: a.pref,
    address_ja: a.jpLines,
    address_en: a.rmLines,
    source: "KEN_ALL.CSV line " + a.sourceLine,
  })), null, 2);
}
