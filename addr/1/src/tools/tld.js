/* TLD directory — country-code rows ship in the HTML; other kinds load on demand. */
(function () {
  var E = window.etool;
  var input = E.el("#tld-q");
  var tbody = E.el("#tld-rows");
  var status = E.el("#tld-status");
  var foot = E.el("#tld-foot");
  var buttons = E.els("#tld-tool .seg button");
  if (!input || !tbody) return;

  var LABEL = { cc: "country-code", g: "generic", idn: "IDN" };
  var kind = "cc";
  var all = null;
  var domIntact = true;          /* 初始 HTML 里的 cc 行是否还在 DOM 中 */
  var ccRows = Array.prototype.slice.call(tbody.querySelectorAll("tr"));

  function label(k) { return LABEL[k] || k; }

  function rowHTML(t) {
    return '<tr data-k="' + t.t + '" data-kind="' + t.k + '">' +
      '<td class="code">.' + t.t + "</td><td>" + label(t.k) + "</td>" +
      '<td class="num">' + t.t.length + "</td>" +
      '<td class="code muted">' + t.l + "</td></tr>";
  }

  function render(list, q, cap) {
    var shown = list.slice(0, cap);
    tbody.innerHTML = shown.length
      ? shown.map(rowHTML).join("")
      : '<tr><td colspan="4" class="empty">No domain matches that filter.</td></tr>';
    domIntact = false;
    foot.textContent = list.length > shown.length
      ? "Showing " + shown.length + " of " + list.length + " matches — narrow the filter to see the rest."
      : "Showing " + list.length + " of " + list.length + " matches.";
    status.textContent = q
      ? list.length + (list.length === 1 ? " match" : " matches") + " for “" + q + "” in " + (kind === "all" ? "all TLDs" : label(kind) + " TLDs") + "."
      : E.fmtInt(list.length) + " " + (kind === "all" ? "TLDs in the root zone" : label(kind) + " TLDs") + " · type to filter the list.";
  }

  function filterDOM(q) {
    var shown = 0, matched = 0;
    ccRows.forEach(function (r) {
      var ok = !q || r.getAttribute("data-k").indexOf(q) !== -1;
      matched += ok ? 1 : 0;
      if (ok && shown < 600) { r.hidden = false; shown++; } else { r.hidden = true; }
    });
    status.textContent = q ? matched + " country-code " + (matched === 1 ? "match" : "matches") + " for “" + q + "”." : "248 country-code TLDs · type a code such as jp, or a country name.";
    foot.textContent = matched > 600 ? "600 of " + matched + " matches shown — narrow the filter." : "Showing " + matched + " country-code domains.";
  }

  function load() {
    if (all) return Promise.resolve(all);
    status.textContent = "Loading the full root-zone list…";
    return E.loadJSON("/data/tlds.json").then(function (d) { all = d; return d; });
  }

  function apply() {
    var q = input.value.trim().toLowerCase().replace(/^\./, "");
    E.syncQuery(q);
    if (kind === "cc" && domIntact) { filterDOM(q); return; }
    load().then(function (d) {
      var pool = kind === "all" ? d : d.filter(function (t) { return t.k === kind; });
      var list = q ? pool.filter(function (t) { return (t.t + " " + (t.c || "")).toLowerCase().indexOf(q) !== -1; }) : pool;
      render(list, q, 600);
    }).catch(function () {
      status.textContent = "The TLD file could not be loaded. Reload the page to try again.";
    });
  }

  buttons.forEach(function (b) {
    b.addEventListener("click", function () {
      kind = b.getAttribute("data-kind");
      buttons.forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      apply();
    });
  });

  input.addEventListener("input", E.debounce(apply, 120));
  input.addEventListener("keydown", function (e) { if (e.key === "Escape") { input.value = ""; apply(); } });

  var q0 = E.initialQuery();
  if (q0) { input.value = q0; apply(); }
})();
