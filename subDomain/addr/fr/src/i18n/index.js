/* 多国多语言配置（法国单元）。

URL 结构「国家为主轴、语言为从属」：
  /fr/            法语工具页（该国主语言）
  /fr/sources/    données et vérification
  /fr/privacy/    confidentialité（noindex,follow，不进 sitemap）
本单元默认语言是 fr，因此 /fr/ 就是法语版本，不再生成 /fr/fr/。
*/
import fr from "./fr.js";

export const SITE = "https://addr.etool007.com";
export const COUNTRY = "fr";
export const COUNTRY_PATH = "/fr";

export const LANGS = [
  {
    code: "fr", slug: "fr", hreflang: "fr", htmlLang: "fr",
    label: "Français", isDefault: true, dict: fr,
  },
];

export const DEFAULT_LANG = "fr"; // x-default 指向法语

const VIEW_PATH = { home: "", sources: "sources", privacy: "privacy" };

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
  const links = LANGS.map((l) => ({ hreflang: l.hreflang, href: langUrl(l, view) }));
  const def = LANGS.find((l) => l.code === DEFAULT_LANG) || LANGS[0];
  links.push({ hreflang: "x-default", href: langUrl(def, view) });
  return links;
}

export const INDEXABLE_VIEWS = ["home", "sources"];
