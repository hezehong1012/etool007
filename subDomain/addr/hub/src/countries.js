/* 国家注册表：hub 首页与 sitemap-index 都从这里取，新增国家只改这一处。 */
export const SITE = "https://addr.etool007.com";

export const COUNTRIES = [
  {
    code: "jp",
    path: "/jp/",
    name: "Japan",
    native: "日本",
    headline: "Japanese address generator",
    summary:
      "Postal code, prefecture, ward or town, block number and a Japanese name, in Japanese, English, Simplified Chinese or Traditional Chinese.",
    langs: ["日本語", "English", "简体中文", "繁體中文"],
    data: "Japan Post KEN_ALL.CSV, 122,975 rows",
    sample: "〒150-0001 東京都渋谷区神宮前 1-2-3",
  },
  {
    code: "us",
    path: "/us/",
    name: "United States",
    native: "United States",
    headline: "US address generator",
    summary:
      "Street, apartment, city, two-letter state and ZIP Code Tabulation Area, with an optional name, phone and email, in USPS mailing layout.",
    langs: ["English"],
    data: "U.S. Census 2020 ZCTA5 files, 33,774 ZCTAs",
    sample: "1428 W Maple Ave Apt 5B, Springfield, IL 62701",
  },
  {
    code: "uk",
    path: "/uk/",
    name: "United Kingdom",
    native: "United Kingdom",
    headline: "UK address generator",
    summary:
      "House number, street, flat, town and a live postcode, in Royal Mail layout, built from the ONS Postcode Directory.",
    langs: ["English (UK)"],
    data: "ONS Postcode Directory, Aug 2026 · 1,797,567 live postcodes",
    sample: "12 High Street, Flat 3, Leeds, LS1 4BS",
  },
  {
    code: "fr",
    path: "/fr/",
    name: "France",
    native: "France",
    headline: "Générateur d'adresses françaises",
    summary:
      "Numéro, type et nom de voie, code postal officiel et commune, dans l'ordre postal français, avec nom, téléphone et e-mail.",
    langs: ["Français"],
    data: "Base officielle des codes postaux (La Poste) · 6 328 codes postaux",
    sample: "12 rue des Lilas, Apt 4, 75011 Paris",
  },
];

/** 各单元自己发布 sitemap，hub 只汇总索引 */
export const SITEMAPS = COUNTRIES.map((c) => `${SITE}${c.path}sitemap.xml`);
