import { toolPages } from "./pages/tools.mjs";
import { trustPages } from "./pages/trust.mjs";

/* 站点页面清单。indexable 缺省为 true；未列入此处的路径不会生成，也不会进 sitemap。 */
export const pages = [...toolPages, ...trustPages];
