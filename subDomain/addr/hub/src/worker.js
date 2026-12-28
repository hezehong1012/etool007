/* hub 的 Worker（构建时复制为 dist/_worker.js）。
   只做一件事：把请求交给静态资源（env.ASSETS）。

   历史说明：这里曾经有一条 MOVED 表，把 /en、/zh-cn、/zh-tw 301 到 /jp/…。
   2026-12-28 确认这四个顶级 URL 是日本工具的四种语言界面、均已收录并冻结，
   因此那三条 301 已删除：/en/、/zh-cn/、/zh-tw/ 现在由 jp worker 直接提供 200。

   更具体的路由（/jp/* /en/* /zh-cn/* /zh-tw/* 与 /us/* /uk/* /fr/* …）由各自的
   Worker 承接，Cloudflare 按「最具体路由优先」匹配，不会走到这里。 */

export default {
  async fetch(request, env) {
    return env.ASSETS.fetch(request);
  },
};
