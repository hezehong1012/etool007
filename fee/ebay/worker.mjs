/* Entry for the assets worker: issues the trailing-slash redirect itself.
   Cloudflare's drop-trailing-slash answers with a 307, which is a temporary redirect — the wrong
   signal for a URL that will never come back. Here /fee/ebay/ gets a 301 to /fee/ebay, and every
   other request is handed to the static assets untouched.
*/
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    /* robots.txt has to answer 200 at the host root: crawlers read it before anything else, and a
       redirecting or missing robots.txt is reported as a site-level blocking issue. The file lives
       with the tool, so this one path is re-pointed at it instead of being served from the apex. */
    if (url.pathname === "/robots.txt") {
      return env.ASSETS.fetch(new URL("/fee/ebay/robots.txt", url));
    }

    if (url.pathname.length > 1 && url.pathname.endsWith("/")) {
      url.pathname = url.pathname.replace(/\/+$/, "") || "/";
      return new Response(null, {
        status: 301,
        headers: { location: url.toString(), "cache-control": "public, max-age=3600" },
      });
    }

    return env.ASSETS.fetch(request);
  },
};
