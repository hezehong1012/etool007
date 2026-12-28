/* 多国多语言配置（美国单元）。

URL 结构遵循「国家为主轴、语言为从属」：
  /us/            该国主语言（en）的工具页
  /us/sources/    数据来源
  /us/privacy/    隐私（noindex,follow，不进 sitemap）
本单元默认语言是 en，因此 /us/ 就是 en 版本，不再额外生成 /us/en/。
*/
import en from "./en.js";

export const SITE = "https://addr.etool007.com";
export const COUNTRY = "us";
export const COUNTRY_PATH = "/us";

export const LANGS = [
  {
    code: "en", slug: "en", hreflang: "en", htmlLang: "en",
    label: "English", isDefault: true, dict: en,
  },
];

export const DEFAULT_LANG = "en"; // x-default 指向英文

const VIEW_PATH = {
  home: "",
  sources: "sources",
  privacy: "privacy",
};

export function langPath(lang, view) {
  const sub = VIEW_PATH[view] || "";
  const base = lang.isDefault ? COUNTRY_PATH : `${COUNTRY_PATH}/${lang.slug}`;
  return sub ? `${base}/${sub}/` : `${base}/`;
}

export function langUrl(lang, view) {
  return SITE + langPath(lang, view);
}

/** 同一国家内的语言替代版本（含 x-default）。绝不跨国家互联。 */
export function alternates(view) {
  const links = LANGS.map((l) => ({
    hreflang: l.hreflang,
    href: langUrl(l, view),
  }));
  const def = LANGS.find((l) => l.code === DEFAULT_LANG) || LANGS[0];
  links.push({ hreflang: "x-default", href: langUrl(def, view) });
  return links;
}

/** 该国家内参与索引的视图（privacy 为 noindex，不进 sitemap） */
export const INDEXABLE_VIEWS = ["home", "sources"];
