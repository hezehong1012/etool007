/* etool007 shared runtime — no dependencies, ~4KB. */
(function () {
  "use strict";

  var cache = new Map();

  function el(sel, root) { return (root || document).querySelector(sel); }
  function els(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function debounce(fn, ms) {
    var t;
    return function () {
      var a = arguments, self = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(self, a); }, ms || 90);
    };
  }

  function loadJSON(url) {
    /* 数据文件按构建日期加版本号，避免浏览器缓存把旧数据留给用户 */
    if (document.body && document.body.getAttribute("data-v")) {
      url += (url.indexOf("?") === -1 ? "?" : "&") + "v=" + document.body.getAttribute("data-v");
    }
    if (!cache.has(url)) {
      cache.set(url, fetch(url, { credentials: "same-origin" }).then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status + " " + url);
        return r.json();
      }).catch(function (e) {
        cache.delete(url);
        throw e;
      }));
    }
    return cache.get(url);
  }

  function copy(text, btn) {
    var done = function () {
      if (!btn) return;
      var old = btn.textContent;
      btn.textContent = "Copied";
      setTimeout(function () { btn.textContent = old; }, 1200);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallback(text); done(); });
    } else {
      fallback(text);
      done();
    }
  }

  function fallback(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (e) { /* noop */ }
    document.body.removeChild(ta);
  }

  function fmtInt(n) {
    return typeof n === "number" ? n.toLocaleString("en-US") : n;
  }

  /* 把查询串写进地址栏，便于分享；不写入历史，避免污染返回键 */
  function syncQuery(q) {
    if (!window.history || !window.history.replaceState) return;
    var url = new URL(window.location.href);
    if (q) url.searchParams.set("q", q); else url.searchParams.delete("q");
    window.history.replaceState(null, "", url.toString());
  }

  function initialQuery() {
    try { return new URL(window.location.href).searchParams.get("q") || ""; } catch (e) { return ""; }
  }

  /* 行内高亮：仅对纯文本单元格生效 */
  function mark(text, q) {
    if (!q) return text;
    var i = text.toLowerCase().indexOf(q.toLowerCase());
    if (i < 0) return text;
    return text.slice(0, i) + "<mark>" + text.slice(i, i + q.length) + "</mark>" + text.slice(i + q.length);
  }

  function escapeHTML(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  /* 键盘：↑/↓ 移动高亮，Enter 打开，Esc 清空 */
  function bindKeys(input, getRows, onMove, onOpen, onClear) {
    input.addEventListener("keydown", function (e) {
      var n = getRows().length;
      if (!n) return;
      if (e.key === "ArrowDown") { e.preventDefault(); onMove(1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); onMove(-1); }
      else if (e.key === "Enter") { e.preventDefault(); onOpen(); }
      else if (e.key === "Escape") { onClear(); }
    });
  }

  window.etool = {
    el: el, els: els, debounce: debounce, loadJSON: loadJSON, copy: copy,
    fmtInt: fmtInt, syncQuery: syncQuery, initialQuery: initialQuery,
    mark: mark, escapeHTML: escapeHTML, bindKeys: bindKeys
  };
})();
