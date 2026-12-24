/* Airport lookup — data is one JSON file (about 1.5 MB) fetched on first need. */
(function () {
  var E = window.etool;
  var input = E.el("#airport-q");
  var tbody = E.el("#airport-rows");
  var status = E.el("#airport-status");
  var foot = E.el("#airport-foot");
  var detail = E.el("#airport-detail");
  if (!input || !tbody) return;

  var data = null;
  var current = [];
  var active = -1;

  function esc(s) { return E.escapeHTML(s); }

  function typeLabel(t) {
    return t === "large_airport" ? "large" : t === "medium_airport" ? "medium" : t === "small_airport" ? "small" : t;
  }

  function render(list, note) {
    current = list;
    active = -1;
    if (note) foot.textContent = note;
    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="empty">No airport matches that search. Try the ICAO code, or the city name.</td></tr>';
      return;
    }
    tbody.innerHTML = list.map(function (a, i) {
      return '<tr data-i="' + i + '" tabindex="0">' +
        '<td class="code">' + esc(a.iata) + "</td>" +
        '<td class="code muted">' + esc(a.icao) + "</td>" +
        "<td>" + esc(a.name) + "</td>" +
        '<td class="hide-sm">' + esc(a.city || "—") + "</td>" +
        '<td class="code hide-sm">' + esc(a.cc) + "</td>" +
        '<td class="hide-sm">' + typeLabel(a.type) + "</td>" +
        '<td class="code muted">' + a.l + "</td></tr>";
    }).join("");
    if (note) foot.textContent = note;
  }

  function paintActive() {
    var rows = tbody.querySelectorAll("tr[data-i]");
    for (var i = 0; i < rows.length; i++) rows[i].classList.toggle("is-active", i === active);
    if (active >= 0 && rows[active]) rows[active].scrollIntoView({ block: "nearest" });
  }

  function show(a) {
    var coords = a.gps ? a.gps.replace(",", ", ") : "—";
    detail.hidden = false;
    detail.innerHTML =
      "<h3>" + esc(a.iata) + " · " + esc(a.name) + "</h3>" +
      '<dl>' +
      "<dt>IATA</dt><dd>" + esc(a.iata) + "</dd>" +
      "<dt>ICAO / ident</dt><dd>" + esc(a.icao) + "</dd>" +
      "<dt>City</dt><dd>" + esc(a.city || "—") + "</dd>" +
      "<dt>Country</dt><dd>" + esc(a.cc) + " · " + esc(a.region || "—") + "</dd>" +
      "<dt>Type</dt><dd>" + typeLabel(a.type) + "</dd>" +
      "<dt>Coordinates</dt><dd>" + esc(coords) + "</dd>" +
      "</dl>" +
      '<div class="src">source line ' + a.l + " in airport-codes.csv · " +
      '<button class="copy" type="button" id="airport-copy">Copy row</button></div>';
    var btn = E.el("#airport-copy");
    if (btn) btn.addEventListener("click", function () {
      E.copy(a.iata + " " + a.icao + " — " + a.name + (a.city ? ", " + a.city : "") + " (" + a.cc + ")", btn);
    });
  }

  function score(a, q) {
    var up = q.toUpperCase();
    if (a.iata === up || a.icao === up) return 0;
    if (a.iata.indexOf(up) === 0 || a.icao.indexOf(up) === 0) return 1;
    if (a.name.toLowerCase().indexOf(q) !== -1) return 2;
    if ((a.city || "").toLowerCase().indexOf(q) !== -1) return 3;
    if (a.cc.toLowerCase() === q) return 4;
    return -1;
  }

  function search(q) {
    if (!data) return;
    q = q.trim().toLowerCase();
    if (!q) {
      render(data.filter(function (a) { return a.type === "large_airport"; }).slice(0, 40),
        "Showing 40 large airports. Type a code, airport or city to search all " + E.fmtInt(data.length) + ".");
      status.textContent = E.fmtInt(data.length) + " airport codes indexed. Search runs in your browser.";
      return;
    }
    var hits = [];
    for (var i = 0; i < data.length; i++) {
      var s = score(data[i], q);
      if (s >= 0) hits.push([s, data[i]]);
    }
    hits.sort(function (x, y) {
      return x[0] - y[0] || (y[1].type === "large_airport") - (x[1].type === "large_airport") || x[1].iata.localeCompare(y[1].iata);
    });
    render(hits.slice(0, 200).map(function (h) { return h[1]; }),
      hits.length > 200 ? "200 of " + E.fmtInt(hits.length) + " matches — add a city or country to narrow." : E.fmtInt(hits.length) + " match" + (hits.length === 1 ? "" : "es") + ".");
    status.textContent = hits.length + " result" + (hits.length === 1 ? "" : "s") + " for “" + input.value.trim() + "”.";
    E.syncQuery(q);
  }

  function load() {
    status.textContent = "Loading the airport index…";
    E.loadJSON("/data/airports.json").then(function (d) {
      data = d;
      search(input.value);
    }).catch(function () {
      status.textContent = "The airport index could not be loaded. Check the connection and reload.";
      tbody.innerHTML = '<tr><td colspan="7" class="empty">Index unavailable. The static table of major airports below still works.</td></tr>';
    });
  }

  input.addEventListener("focus", function () { if (!data) load(); }, { once: true });
  input.addEventListener("input", E.debounce(function () { search(input.value); }, 110));
  tbody.addEventListener("click", function (e) {
    var tr = e.target.closest("tr[data-i]");
    if (!tr) return;
    active = Number(tr.getAttribute("data-i"));
    paintActive();
    show(current[active]);
  });
  E.bindKeys(input,
    function () { return current; },
    function (dir) { if (!current.length) return; active = (active + dir + current.length) % current.length; paintActive(); },
    function () { if (active >= 0 && current[active]) show(current[active]); },
    function () { input.value = ""; search(""); });

  var q0 = E.initialQuery();
  if (q0) input.value = q0;
  load();
})();
