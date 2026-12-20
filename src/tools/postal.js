/* Postal lookup — chunked by first character.
   数据集粒度不同，这里按国家把输入裁到该数据集真正持有的层级：
   US = 5 位 ZIP；CA = 3 位 FSA；GB = outward code（2–4 位，空格前那一段）。
*/
(function () {
  var E = window.etool;
  var input = E.el("#postal-q");
  var tbody = E.el("#postal-rows");
  var status = E.el("#postal-status");
  var foot = E.el("#postal-foot");
  var detail = E.el("#postal-detail");
  var btns = E.els("#postal-tool .seg button");
  if (!input || !tbody) return;

  var country = "US";
  var current = [];
  var active = -1;
  var seen = {};

  var MINLEN = { US: 3, CA: 3, GB: 2 };
  var RULES = {
    US: {
      scope: "5-digit ZIP",
      example: "90210",
      trim: function (raw) { return (raw.match(/\d/g) || []).join("").slice(0, 5); },
      fmt: /^\d{5}$/,
      hint: "US ZIPs are five digits, for example 90210. ZIP+4 is truncated to the first five."
    },
    CA: {
      scope: "3-character FSA",
      example: "K1A",
      trim: function (raw) { return raw.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 3); },
      fmt: /^[A-Z]\d[A-Z]$/,
      hint: "This dataset holds forward sortation areas (letter-digit-letter), not full six-character codes. K1A 0B1 is matched as K1A."
    },
    GB: {
      scope: "outward code",
      example: "SW1A",
      trim: function (raw) {
        var s = raw.toUpperCase().trim();
        var head = s.split(/\s+/)[0];
        return (head.match(/[0-9A-Z]/g) || []).join("").slice(0, 4);
      },
      fmt: /^[A-Z]{1,2}\d[A-Z\d]?$/,
      hint: "This dataset holds outward codes such as SW1 or SW1A, not unit postcodes. SW1A 1AA is matched as SW1A."
    }
  };

  function norm(s) { return (s || "").toUpperCase().replace(/[^0-9A-Z]/g, ""); }

  function loadChunk(cc, key) {
    var id = cc + "-" + key;
    if (id in seen) return Promise.resolve(seen[id]);
    return E.loadJSON("/data/postal/" + id + ".json").then(function (d) {
      seen[id] = d;
      return d;
    }).catch(function () {
      seen[id] = null;
      return null;
    });
  }

  function render(list, note) {
    current = list;
    active = -1;
    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="empty">No code in this dataset matches. Try the full code, or another country tab.</td></tr>';
    } else {
      tbody.innerHTML = list.map(function (r, i) {
        return '<tr data-i="' + i + '" tabindex="0">' +
          '<td class="code">' + E.escapeHTML(r[0]) + "</td>" +
          "<td>" + E.escapeHTML(r[1]) + "</td>" +
          "<td>" + E.escapeHTML(r[2] || "—") + "</td>" +
          '<td class="hide-sm">' + E.escapeHTML(r[4] || "—") + "</td>" +
          '<td class="code muted">' + r[7] + "</td></tr>";
      }).join("");
    }
    if (note) foot.textContent = note;
  }

  function paintActive() {
    var rows = tbody.querySelectorAll("tr[data-i]");
    for (var i = 0; i < rows.length; i++) rows[i].classList.toggle("is-active", i === active);
    if (active >= 0 && rows[active]) rows[active].scrollIntoView({ block: "nearest" });
  }

  function show(r) {
    detail.hidden = false;
    detail.innerHTML =
      "<h3>" + E.escapeHTML(r[0]) + " — " + E.escapeHTML(r[1]) + "</h3>" +
      "<dl>" +
      "<dt>Code in source</dt><dd>" + E.escapeHTML(r[0]) + "</dd>" +
      "<dt>Place</dt><dd>" + E.escapeHTML(r[1]) + "</dd>" +
      "<dt>Admin area</dt><dd>" + E.escapeHTML(r[2] || "—") + " · " + E.escapeHTML(r[3] || "—") + "</dd>" +
      "<dt>County</dt><dd>" + E.escapeHTML(r[4] || "—") + "</dd>" +
      "<dt>Latitude</dt><dd>" + (r[5] == null ? "—" : r[5]) + "</dd>" +
      "<dt>Longitude</dt><dd>" + (r[6] == null ? "—" : r[6]) + "</dd>" +
      "</dl>" +
      '<div class="src">source line ' + r[7] + " in " + country + ".txt (GeoNames) · " +
      '<button class="copy" type="button" id="postal-copy">Copy</button></div>';
    var b = E.el("#postal-copy");
    if (b) b.addEventListener("click", function () {
      E.copy(r[0] + " " + r[1] + (r[2] ? ", " + r[2] : "") + " (" + country + ")", b);
    });
  }

  function run() {
    var raw = input.value.trim();
    var rule = RULES[country];
    var q = rule.trim(raw);
    E.syncQuery(raw);
    if (!q) {
      render([], "Type a postal code. Results appear here, with the source line for each.");
      status.textContent = "Pick a country, then type a code. Nothing leaves your browser.";
      detail.hidden = true;
      return;
    }
    var letters = /[A-Za-z]/.test(raw);
    if (country === "US" && letters) {
      render([], "Switch the country tab above to search a code that contains letters.");
      status.textContent = "That input contains letters. US ZIPs are digits only — Canadian and UK codes contain letters, so pick their tab.";
      detail.hidden = true;
      return;
    }
    if (country !== "US" && !letters) {
      render([], "Switch the country tab above, or type the letter part of the code.");
      status.textContent = "Codes in this dataset always contain letters — " + rule.example + " is a valid shape. Digits alone cannot match.";
      detail.hidden = true;
      return;
    }
    if (q.length < MINLEN[country]) {
      render([], "Type a little more of the code.");
      status.textContent = "Type at least " + MINLEN[country] + " characters. " + rule.example + " is a full example in this dataset.";
      detail.hidden = true;
      return;
    }
    var key = q.charAt(0);
    status.textContent = "Loading codes beginning with " + key + "…";
    loadChunk(country, key).then(function (chunk) {
      if (!chunk) {
        render([], "");
        status.textContent = "This dataset has no " + country + " codes beginning with “" + key + "”.";
        foot.textContent = "Nothing to show for that starting character.";
        return;
      }
      var exact = [], prefix = [];
      for (var i = 0; i < chunk.length; i++) {
        var c = norm(chunk[i][0]);
        if (c === q) exact.push(chunk[i]);
        else if (c.indexOf(q) === 0 && q.length < c.length) prefix.push(chunk[i]);
      }
      var list = exact.concat(prefix).slice(0, 200);
      render(list, list.length ? "Click a row for coordinates and the source line." : "No match inside the “" + key + "” block.");
      var msg = exact.length + " exact, " + prefix.length + " prefix · " + E.fmtInt(chunk.length) + " codes beginning with " + key + " loaded";
      if (norm(raw) !== q) msg += " · matched on " + rule.scope + " (“" + q + "”)";
      status.textContent = msg;
      if (!exact.length && !prefix.length && !rule.fmt.test(q)) status.textContent += ". " + rule.hint;
      if (list.length) show(list[0]);
      else detail.hidden = true;
    });
  }

  btns.forEach(function (b) {
    b.addEventListener("click", function () {
      country = b.getAttribute("data-country");
      btns.forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      detail.hidden = true;
      input.placeholder = RULES[country].example;
      run();
    });
  });

  input.addEventListener("input", E.debounce(run, 140));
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
    function () { input.value = ""; run(); });

  var q0 = E.initialQuery();
  if (q0) { input.value = q0; run(); }
})();
