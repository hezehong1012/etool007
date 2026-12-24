/* 多语言配置与 URL / hreflang 辅助。
   视图 view: home | sources | about | privacy */
import ja from "./ja.js";
import en from "./en.js";
import zhCn from "./zh-cn.js";
import zhTw from "./zh-tw.js";

export const SITE = "https://addr.etool007.com";

export const LANGS = [
  { code: "ja", slug: "jp", hreflang: "ja", htmlLang: "ja", label: "日本語", dict: ja },
  { code: "en", slug: "en", hreflang: "en", htmlLang: "en", label: "English", dict: en },
  { code: "zh-cn", slug: "zh-cn", hreflang: "zh-CN", htmlLang: "zh-CN", label: "简体中文", dict: zhCn },
  { code: "zh-tw", slug: "zh-tw", hreflang: "zh-TW", htmlLang: "zh-TW", label: "繁體中文", dict: zhTw },
];

export const DEFAULT_LANG = "en"; // x-default 指向英文

const VIEW_PATH = {
  home: "",
  sources: "sources",
  about: "about",
  privacy: "privacy",
};

export function viewSlug(view) {
  return VIEW_PATH[view] || "";
}

/** 某语言某视图的规范 URL 路径（以 / 结尾） */
export function langPath(slug, view) {
  const sub = viewSlug(view);
  return sub ? `/${slug}/${sub}/` : `/${slug}/`;
}

/** 某语言某视图的完整规范 URL */
export function langUrl(slug, view) {
  return SITE + langPath(slug, view);
}

/** 该视图在所有语言下的 hreflang alternates（含 x-default） */
export function alternates(view) {
  const links = LANGS.map((l) => ({
    hreflang: l.hreflang,
    href: langUrl(l.slug, view),
  }));
  const def = LANGS.find((l) => l.code === DEFAULT_LANG);
  links.push({ hreflang: "x-default", href: langUrl(def.slug, view) });
  return links;
}
