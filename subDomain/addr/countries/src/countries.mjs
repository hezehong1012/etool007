/* 除日本以外的国家注册表：合并脚本与回归测试共用这一处。
   新增国家 = 在这里加一行 + countries/wrangler.toml 加两条路由 + hub 的
   src/countries.js 加一条展示信息 + sitemap-index 会自动带上。 */
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ADDR = path.join(__dirname, "..", ".."); // subDomain/addr

export const SITE = "https://addr.etool007.com";

/** src 是各自单元构建产物里的国家目录；dist 是合并后的目录名（两者都是 {cc}） */
export const COUNTRIES = [
  { code: "us", src: path.join(ADDR, "us", "dist", "us") },
  { code: "uk", src: path.join(ADDR, "uk", "dist", "uk") },
  { code: "fr", src: path.join(ADDR, "fr", "dist", "fr") },
];

/** 日本簇的四个顶级根：合并目录里绝不能出现 */
export const FORBIDDEN_ROOTS = ["jp", "en", "zh-cn", "zh-tw"];

/** 根级文件归 hub：合并目录里绝不能出现 */
export const FORBIDDEN_FILES = ["robots.txt", "sitemap-index.xml"];

export const OUT_DIR = path.join(ADDR, "countries", "dist");

/* 站内「其他地址工具」导航（页脚）。各国家单元构建时读这一份，避免三处各写一套漂移。
   注意：jp 只是出链目标，日本簇的页面与路由一律不动。
   新增国家 = 在这里加一行；语言名称缺某个语言时回落到 en。 */
export const NAV = [
  { path: "/us/", label: { en: "United States", fr: "États-Unis" } },
  { path: "/uk/", label: { en: "United Kingdom", fr: "Royaume-Uni" } },
  { path: "/fr/", label: { en: "France", fr: "France" } },
  { path: "/jp/", label: { en: "Japan (Japanese)", fr: "Japon (japonais)" } },
];

/** 导航块的标题，按语言取 */
export const NAV_LABEL = {
  en: "Other address tools",
  fr: "Autres générateurs d’adresses",
};
