/* regions.js —— 美国州所属的人口普查区（Census region / division 的上一级）。
 *
 * 分组口径：U.S. Census Bureau 四大区（Northeast / Midwest / South / West）。
 * Puerto Rico 属「岛屿地区」，不在四大区内，单列一组。
 * 分组顺序即下拉里的展示顺序；组内按州名排序由调用方负责。
 *
 * 校验：tests/check.mjs 断言每个州恰好落在一组里，且四组 + PR 覆盖全部 52 条数据。
 */

const MEMBERS = {
  Northeast: ["CT", "ME", "MA", "NH", "RI", "VT", "NJ", "NY", "PA"],
  Midwest: ["IL", "IN", "MI", "OH", "WI", "IA", "KS", "MN", "MO", "NE", "ND", "SD"],
  South: ["DE", "DC", "FL", "GA", "MD", "NC", "SC", "VA", "WV",
    "AL", "KY", "MS", "TN", "AR", "LA", "OK", "TX"],
  West: ["AZ", "CO", "ID", "MT", "NV", "NM", "UT", "WY", "AK", "CA", "HI", "OR", "WA"],
  "Puerto Rico": ["PR"],
};

export const REGION_ORDER = Object.keys(MEMBERS);

const REGION_OF = {};
for (const [region, list] of Object.entries(MEMBERS)) {
  for (const abbr of list) REGION_OF[abbr] = region;
}

/** @param {string} abbr 两位州缩写，如 "PA" */
export function groupOf(abbr) {
  return REGION_OF[String(abbr)] || "";
}
