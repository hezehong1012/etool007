/* 多国多语言配置（英国单元）。

URL 结构「国家为主轴、语言为从属」：
  /uk/            英语（英国主语言）工具页
  /uk/sources/    data sources
  /uk/privacy/    privacy（noindex,follow，不进 sitemap）
本单元默认语言是 en-GB，因此 /uk/ 就是英文版，不再生成 /uk/en/。
*/
import en from "./en.js";

export const SITE = "https://addr.etool007.com";
export const COUNTRY = "uk";
export const COUNTRY_PATH = "/uk";

export const LANGS = [
  {
    code: "en", slug: "en", hreflang: "en-GB", htmlLang: "en-GB",
    label: "English", isDefault: true, dict: en,
  },
];

export const DEFAULT_LANG = "en";

const VIEW_PATH = { home: "", sources: "sources", privacy: "privacy" };

export function langPath(lang, view) {
  const sub = VIEW_PATH[view] || "";
  const base = lang.isDefault ? COUNTRY_PATH : `${COUNTRY_PATH}/${lang.slug}`;
  return sub ? `${base}/${sub}/` : `${base}/`;
}

export function langUrl(lang, view) {
  return SITE + langPath(lang, view);
}

export function alternates(view) {
  const links = LANGS.map((l) => ({ hreflang: l.hreflang, href: langUrl(l, view) }));
  const def = LANGS.find((l) => l.code === DEFAULT_LANG) || LANGS[0];
  links.push({ hreflang: "x-default", href: langUrl(def, view) });
  return links;
}

export const INDEXABLE_VIEWS = ["home", "sources"];
