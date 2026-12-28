/* 多言語設定・URL / hreflang 補助（日本ユニット）。

   日本は「国の下に言語」ではなく、四本の独立した顶级 URL を持つ。
   2026-12-28 時点でいずれも公開・収録済みなので、**構造は永久凍結**：
     /jp/      日本語
     /en/      英語
     /zh-cn/   簡体字中国語
     /zh-tw/   繁体字中国語
   他の国（us / uk / fr / tw / hk …）は国が先・言語が後（/{cc}/ + /{cc}/{lang}/）。
   この二つの型を混ぜない。

   資産（style.css / tools / data）は /jp/ 配下に一つだけ置き、四言語で共用する。
   视图 view: home | sources | about | privacy */
import ja from "./ja.js";
import en from "./en.js";
import zhCn from "./zh-cn.js";
import zhTw from "./zh-tw.js";

export const SITE = "https://addr.etool007.com";
export const COUNTRY = "jp";

/** 主言語（日本語）の根。資産・sitemap・404 はこの下に置く */
export const COUNTRY_PATH = "/jp";

export const LANGS = [
  {
    code: "ja", slug: "ja", root: "/jp", hreflang: "ja", htmlLang: "ja",
    label: "日本語", isDefault: true, dict: ja,
  },
  {
    code: "en", slug: "en", root: "/en", hreflang: "en", htmlLang: "en",
    label: "English", dict: en,
  },
  {
    code: "zh-cn", slug: "zh-cn", root: "/zh-cn", hreflang: "zh-CN", htmlLang: "zh-CN",
    label: "简体中文", dict: zhCn,
  },
  {
    code: "zh-tw", slug: "zh-tw", root: "/zh-tw", hreflang: "zh-TW", htmlLang: "zh-TW",
    label: "繁體中文", dict: zhTw,
  },
];

export const DEFAULT_LANG = "en"; // x-default は英語（現行どおり）

/** 凍結された四本の根。ここに載っている URL は 301 も canonical 変更も禁止 */
export const FROZEN_ROOTS = LANGS.map((l) => l.root);

/** あるパスが日本簇の中にあるか（/jp/x、/en/x …） */
export function inCluster(pathname) {
  return FROZEN_ROOTS.some((r) => pathname === r || pathname === r + "/" || pathname.startsWith(r + "/"));
}

const VIEW_PATH = {
  home: "",
  sources: "sources",
  about: "about",
  privacy: "privacy",
};

export function viewSlug(view) {
  return VIEW_PATH[view] || "";
}

/** 某語言某視圖的規範 URL 路徑（以 / 結尾）。語言各自有頂級根。 */
export function langPath(lang, view) {
  const sub = viewSlug(view);
  return sub ? `${lang.root}/${sub}/` : `${lang.root}/`;
}

/** 某語言某視圖的完整規範 URL */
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

/** 参与索引的视图（privacy 是 noindex，不进 sitemap） */
export const INDEXABLE_VIEWS = ["home", "sources", "about"];
