/* US HTS lookup + duty arithmetic.
   Data is served one chapter at a time (/data/hts/CC.json); headings and chapter
   titles come from /data/hts/{headings,index}.json so a keyword search does not
   pull the whole schedule into the browser.
   Arithmetic is deliberately conservative: only rates that can be read off the
   printed line are computed, and every result shows the exact source line. */
(function () {
  var E = window.etool;
  var input = E.el("#duty-q");
  var tbody = E.el("#duty-rows");
  var status = E.el("#duty-status");
  var foot = E.el("#duty-foot");
  var detail = E.el("#duty-detail");
  if (!input || !tbody) return;

  var GH = "https://github.com/hezehong1012/etool007/blob/master/data/raw/hts/chapter-";
  var RAW = "https://raw.githubusercontent.com/hezehong1012/etool007/master/data/raw/hts/chapter-";
  var CAP = 300;

  var index = null;    // [{c,n,t}]
  var headings = null; // [{h,d,c}]
  var seen = {};       // chapter -> chunk (or null)
  var current = [];    // rows in the table
  var ctx = null;      // {c,t} of the chapter behind current rows
  var active = -1;
  var mode = "code";

  function digits(s) { return (s || "").match(/\d/g) ? (s.match(/\d/g) || []).join("") : ""; }
  function fmt(n) { return Number(n).toLocaleString("en-US"); }
  function unit(u) { return String(u || "").toLowerCase().replace(/[^a-z0-9]/g, ""); }

  function loadChapter(cc) {
    if (cc in seen) return Promise.resolve(seen[cc]);
    return E.loadJSON("/data/hts/" + cc + ".json").then(function (d) {
      seen[cc] = d;
      return d;
    }).catch(function () {
      seen[cc] = null;
      return null;
    });
  }

  function loadIndex() {
    if (index) return Promise.resolve(index);
    return E.loadJSON("/data/hts/index.json").then(function (d) { index = d; return d; });
  }

  function loadHeadings() {
    if (headings) return Promise.resolve(headings);
    return E.loadJSON("/data/hts/headings.json").then(function (d) { headings = d; return d; });
  }

  /* ---------- rate reading ---------- */

  function seg(s) {
    s = String(s || "").trim().replace(/\s+/g, " ");
    if (!s) return { k: "empty", raw: s };
    if (/^free$/i.test(s)) return { k: "free", v: 0, raw: s };
    var m = s.match(/^(\d+(?:\.\d+)?)\s*%$/);
    if (m) return { k: "adv", v: parseFloat(m[1]), raw: s };
    m = s.match(/^(\$)?\s*(\d+(?:\.\d+)?)\s*(¢|cents?|c(?![a-z]))?\s*(?:\/\s*([A-Za-z0-9.]+))?$/i);
    if (m) {
      var usd = m[1] ? parseFloat(m[2]) : (m[3] ? parseFloat(m[2]) / 100 : null);
      if (usd !== null && usd !== undefined) {
        return { k: "spec", v: usd, unit: (m[4] || "").replace(/\.$/, ""), raw: s };
      }
    }
    return { k: "text", raw: s };
  }

  function parseRate(text) {
    var t = String(text || "").trim().replace(/\s+/g, " ");
    var out = { raw: t, parts: [], kind: "empty" };
    if (!t) return out;
    if (/^free$/i.test(t)) { out.kind = "free"; return out; }
    if (/applicable subheading/i.test(t)) { out.kind = "ref"; return out; }
    if (/^see\b/i.test(t)) { out.kind = "ref"; return out; }
    var raw = t.split("+");
    for (var i = 0; i < raw.length; i++) {
      var p = seg(raw[i]);
      if (p.k !== "empty") out.parts.push(p);
    }
    if (!out.parts.length) out.kind = "empty";
    else if (out.parts.some(function (p) { return p.k === "text"; })) out.kind = "text";
    else out.kind = "calc";
    return out;
  }

  function specialSegments(text) {
    var t = String(text || "").trim();
    var segs = [], m, re = /([^()]*)\(([^)]*)\)/g, last = 0;
    while ((m = re.exec(t))) {
      var codes = m[2].split(/[,\s]+/).filter(function (x) { return /^[A-Za-z0-9+]{1,4}$/.test(x); });
      if (codes.length) segs.push({ rate: m[1].trim(), codes: codes });
      last = re.lastIndex;
    }
    return { segs: segs, tail: t.slice(last).trim() };
  }

  function money(x) {
    return "$" + x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  /* ---------- table ---------- */

  function render(rows, note) {
    current = rows;
    active = -1;
    if (!rows.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="empty">Nothing matches yet. Try a full code, a heading, or a word from the product description.</td></tr>';
    } else {
      tbody.innerHTML = rows.map(function (r, i) {
        var pad = mode === "code" ? "padding-left:" + Math.min(r.ind || 0, 4) * 10 + "px;" : "";
        return '<tr data-i="' + i + '" tabindex="0">' +
          '<td class="code">' + E.escapeHTML(r.h) + "</td>" +
          '<td style="' + pad + '">' + E.escapeHTML(r.d || "") + "</td>" +
          '<td class="code hide-sm">' + E.escapeHTML(r.g || "—") + "</td>" +
          '<td class="code hide-sm">' + E.escapeHTML(shorten(r.s)) + "</td>" +
          '<td class="code hide-sm">' + E.escapeHTML(r.o || "—") + "</td>" +
          '<td class="code muted">' + (mode === "kw" ? "ch " + r.c : r.l ? r.l : "—") + "</td></tr>";
      }).join("");
    }
    if (note) foot.textContent = note;
  }

  function shorten(s) {
    if (!s) return "—";
    return s.length > 46 ? s.slice(0, 44) + "…" : s;
  }

  function paintActive() {
    var rows = tbody.querySelectorAll("tr[data-i]");
    for (var i = 0; i < rows.length; i++) rows[i].classList.toggle("is-active", i === active);
    if (active >= 0 && rows[active]) rows[active].scrollIntoView({ block: "nearest" });
  }

  /* ---------- detail + calculator ---------- */

  function show(r) {
    if (!r) return;
    detail.hidden = false;
    var ch = r.c || (ctx ? ctx.c : "");
    var chTitle = r.ct || (ctx ? ctx.t : "");
    var g = parseRate(r.g);
    var special = specialSegments(r.s);

    detail.innerHTML =
      "<h3>" + E.escapeHTML(r.h) + " — " + E.escapeHTML(r.d || "") + "</h3>" +
      "<dl>" +
      (ch ? "<dt>Chapter</dt><dd>" + E.escapeHTML(ch) + " · " + E.escapeHTML(chTitle) + "</dd>" : "") +
      (r.p ? "<dt>Under</dt><dd>" + E.escapeHTML(r.p) + "</dd>" : "") +
      "<dt>General rate</dt><dd>" + (r.g ? E.escapeHTML(r.g) : "— not printed on this line") + "</dd>" +
      "<dt>Special rate</dt><dd>" + (r.s ? E.escapeHTML(r.s) : "—") + "</dd>" +
      "<dt>Column 2 rate</dt><dd>" + (r.o ? E.escapeHTML(r.o) : "—") + "</dd>" +
      (r.u && r.u.length ? "<dt>Unit of quantity</dt><dd>" + E.escapeHTML(r.u.join(" · ")) + "</dd>" : "") +
      (r.fn ? "<dt>Footnote</dt><dd>" + E.escapeHTML(r.fn) + "</dd>" : "") +
      (r.ad ? "<dt>Additional duties</dt><dd>" + E.escapeHTML(r.ad) + "</dd>" : "") +
      "</dl>" +
      (special.segs.length
        ? '<div class="prog-list"><span class="muted">Program codes printed on this line:</span> ' +
          special.segs.map(function (s) {
            return '<span class="tag">' + (s.rate ? E.escapeHTML(s.rate) + " — " : "") + E.escapeHTML(s.codes.join(", ")) + "</span>";
          }).join(" ") +
          (special.tail ? ' <span class="muted">' + E.escapeHTML(special.tail) + "</span>" : "") +
          "</div>"
        : "") +
      '<div class="calc">' +
      '<div class="calc-head">Duty on this line</div>' +
      '<div class="calc-grid">' +
      '<label>Customs value (USD)<input id="calc-value" type="number" min="0" step="0.01" inputmode="decimal" placeholder="1000"></label>' +
      '<label>Rate column<select id="calc-col"><option value="g">General</option><option value="o">Column 2</option>' +
      (special.segs.length ? '<option value="s">Special (FTA program)</option>' : "") +
      "</select></label>" +
      (special.segs.length
        ? '<label id="calc-prog-wrap" hidden>Program<select id="calc-prog"></select></label>'
        : "") +
      '<label>Quantity (optional)<input id="calc-qty" type="number" min="0" step="0.001" inputmode="decimal" placeholder="—"><span id="calc-unit" class="muted"></span></label>' +
      "</div>" +
      '<div id="calc-out" class="calc-out">Enter a value to see the arithmetic behind the number.</div>' +
      "</div>" +
      '<div class="src">source line ' + (r.l || "—") + " of chapter-" + ch + ".json (USITC export, 2026 HTS Rev 24) · " +
      '<a href="' + GH + ch + '.json' + (r.l ? "#L" + r.l : "") + '" rel="nofollow noopener">open at that line</a> · ' +
      '<a href="' + RAW + ch + '.json" rel="nofollow noopener">download the file</a> · ' +
      '<button class="copy" type="button" id="duty-copy">Copy code</button></div>';

    bindCalc(r, special);
    var b = E.el("#duty-copy");
    if (b) b.addEventListener("click", function () {
      E.copy(r.h, b);
    });
  }

  function bindCalc(r, special) {
    var val = E.el("#calc-value");
    var col = E.el("#calc-col");
    var qty = E.el("#calc-qty");
    var prog = E.el("#calc-prog");
    var progWrap = E.el("#calc-prog-wrap");
    var out = E.el("#calc-out");
    var unitEl = E.el("#calc-unit");
    if (!val || !out) return;

    if (prog) {
      special.segs.forEach(function (s) {
        s.codes.forEach(function (c) {
          if (!prog.querySelector('option[value="' + c + '"]')) {
            var o = document.createElement("option");
            o.value = c; o.textContent = c;
            prog.appendChild(o);
          }
        });
      });
    }

    function rateText() {
      var c = col.value;
      if (c === "o") return r.o || "";
      if (c === "s") {
        if (!prog || !prog.value) return "";
        var hit = null;
        special.segs.forEach(function (s) {
          if (s.codes.indexOf(prog.value) !== -1) hit = s.rate;
        });
        return hit || "";
      }
      return r.g || "";
    }

    function paint() {
      var text = rateText();
      var rate = parseRate(text);
      var v = val.value === "" ? null : parseFloat(val.value);
      var q = qty.value === "" ? null : parseFloat(qty.value);
      var bits = [];

      if (col.value === "s") {
        progWrap.hidden = false;
        if (!prog.value) {
          out.innerHTML = '<span class="muted">Pick a program code. The schedule prints a separate rate for each one.</span>';
          return;
        }
      } else if (progWrap) {
        progWrap.hidden = true;
      }

      bits.push("Printed rate: <b>" + (text ? E.escapeHTML(text) : "none on this line") + "</b>");

      if (rate.kind === "empty") {
        bits.push("This line prints no rate of its own — heading and break-out rows carry the duty on the lines beneath them. Pick a longer code.");
        out.innerHTML = bits.join("<br>");
        return;
      }
      if (rate.kind === "free") {
        bits.push("Free: duty is $0.00 regardless of value.");
        out.innerHTML = bits.join("<br>");
        return;
      }
      if (rate.kind === "ref" || rate.kind === "text") {
        bits.push("Not computed here: this rate points at another subheading or a note instead of a number. Read it against the HTS and the General Notes; no arithmetic on this site can replace that.");
        out.innerHTML = bits.join("<br>");
        return;
      }

      var adv = 0, spec = 0, units = [], needQty = false;
      rate.parts.forEach(function (p) {
        if (p.k === "adv" || p.k === "free") adv += p.v || 0;
        else if (p.k === "spec") { spec += p.v; if (p.unit) units.push(p.unit); }
      });

      if (units.length) unitEl.textContent = " in " + units.join(" · ");
      else unitEl.textContent = "";

      if (v === null) {
        bits.push("Enter the customs value to finish the calculation.");
        out.innerHTML = bits.join("<br>");
        return;
      }

      var duty = v * adv / 100;
      var lines = [];
      if (adv) lines.push(v.toLocaleString("en-US", { maximumFractionDigits: 2 }) + " × " + adv + "% = " + money(v * adv / 100));

      if (spec) {
        if (q === null) {
          needQty = true;
          lines.push("Specific part: " + money(spec) + " per " + (units[0] || "unit") + " — add a quantity to include it.");
        } else {
          duty += q * spec;
          lines.push(q.toLocaleString("en-US", { maximumFractionDigits: 3 }) + " × " + money(spec) + " = " + money(q * spec));
        }
      }

      out.innerHTML =
        bits.join("<br>") +
        '<div class="calc-num">' + money(duty) + (needQty ? " <span class=\"muted\">(ad valorem part only)</span>" : "") + "</div>" +
        '<div class="calc-steps">' + lines.join("<br>") + "</div>" +
        (v > 0 ? '<div class="muted" style="font-size:.84rem">Effective rate: ' + (duty / v * 100).toFixed(2) + "% of customs value.</div>" : "") +
        '<div class="muted" style="font-size:.8rem;margin-top:6px">Customs duty only. Merchandise processing fee, Section 301/232 duties, AD/CVD and quotas are not included; whether a special rate applies is decided by the product-specific origin rule in the HTS General Notes, not by the program code alone.</div>';
    }

    [val, qty].forEach(function (i) { if (i) i.addEventListener("input", paint); });
    [col, prog].forEach(function (i) { if (i) i.addEventListener("change", paint); });
    paint();
  }

  /* ---------- search ---------- */

  function empty(note, st) {
    render([], note);
    status.textContent = st;
    detail.hidden = true;
  }

  function codeSearch(dg) {
    mode = "code";
    var cc = dg.slice(0, 2);
    status.textContent = "Loading chapter " + cc + "…";
    loadChapter(cc).then(function (ch) {
      if (!ch) {
        empty("Chapter " + cc + " is not in this build of the schedule.",
          "The HTS has no chapter " + cc + " (chapters 77 is reserved and never published; 98 and 99 exist but hold special provisions).");
        return;
      }
      ctx = { c: ch.c, t: ch.t };
      var hits = [];
      for (var i = 0; i < ch.lines.length; i++) {
        var l = ch.lines[i];
        if (digits(l.h).indexOf(dg) === 0) hits.push(l);
      }
      var list = hits.slice(0, CAP);
      list.forEach(function (l) { l.c = ch.c; l.ct = ch.t; });
      render(list, list.length
        ? "Click a row for the printed rates, the source line and the duty calculator. Matches capped at " + CAP + " rows."
        : "No code in chapter " + cc + " starts with " + dg + ". Try fewer digits, or search a word.");
      status.textContent = hits.length
        ? hits.length + " of " + fmt(ch.lines.length) + " code rows in chapter " + ch.c + " match “" + input.value.trim() + "”" + (hits.length > CAP ? " · showing the first " + CAP : "")
        : "Nothing in chapter " + ch.c + " starts with “" + dg + "”.";
      if (list.length) { active = 0; paintActive(); show(list[0]); } else detail.hidden = true;
    });
  }

  function kwSearch(q) {
    mode = "kw";
    status.textContent = "Searching chapter titles and 4-digit headings…";
    Promise.all([loadIndex(), loadHeadings()]).then(function (res) {
      var idx = res[0] || [], hd = res[1] || [];
      var needle = q.toLowerCase();
      var byCh = {};
      idx.forEach(function (c) { byCh[c.c] = c.t; });
      var rows = [];
      hd.forEach(function (h) {
        if ((h.d || "").toLowerCase().indexOf(needle) !== -1) {
          rows.push({ h: h.h, d: h.d, c: h.c, ct: byCh[h.c] || "" });
        }
      });
      var chHits = idx.filter(function (c) { return (c.t || "").toLowerCase().indexOf(needle) !== -1; });
      chHits.forEach(function (c) {
        if (!rows.some(function (r) { return r.c === c.c; })) {
          rows.unshift({ h: "chapter " + c.c, d: c.t, c: c.c, ct: c.t });
        }
      });
      ctx = null;
      render(rows.slice(0, CAP), rows.length
        ? "A word search matches headings, not products. Pick a heading to load its chapter and the codes underneath."
        : "No heading or chapter title contains that word.");
      status.textContent = rows.length
        ? rows.length + " headings or chapters contain “" + q + "”" + (rows.length > CAP ? " · showing the first " + CAP : "")
        : "No match for “" + q + "”. HTS wording is formal — try a noun such as “sweater”, “valve” or “bicycle”.";
      if (rows.length) { active = 0; paintActive(); } else detail.hidden = true;
    });
  }

  function go() {
    var raw = input.value.trim();
    E.syncQuery(raw);
    if (!raw) {
      empty("Type a code such as 6101.20.00, a heading such as 6101, or a word such as sweater.",
        "Codes search by prefix; words search 961 headings and 99 chapter titles. Nothing leaves your browser.");
      return;
    }
    var dg = digits(raw);
    if (!dg) { kwSearch(raw); return; }
    if (dg.length < 2) {
      empty("Two digits are the minimum — the first two identify the chapter.",
        "“" + raw + "” has one digit. A chapter number is two digits, for example 61 for apparel.");
      return;
    }
    codeSearch(dg);
  }

  input.addEventListener("input", E.debounce(go, 170));
  tbody.addEventListener("click", function (e) {
    var tr = e.target.closest("tr[data-i]");
    if (!tr) return;
    active = Number(tr.getAttribute("data-i"));
    paintActive();
    var r = current[active];
    if (mode === "kw") {
      var dg = digits(r.h);
      input.value = dg || "";
      go();
      return;
    }
    show(r);
  });
  E.bindKeys(input,
    function () { return current; },
    function (dir) {
      if (!current.length || mode === "kw") return;
      active = (active + dir + current.length) % current.length;
      paintActive();
    },
    function () { if (mode === "code" && active >= 0 && current[active]) show(current[active]); },
    function () { input.value = ""; go(); });

  /* chapter buttons rendered by the build */
  E.els("[data-ch]").forEach(function (b) {
    b.addEventListener("click", function () {
      input.value = b.getAttribute("data-ch");
      go();
      input.focus();
      var y = input.getBoundingClientRect().top + window.pageYOffset - 80;
      window.scrollTo({ top: y, behavior: "smooth" });
    });
  });

  var q0 = E.initialQuery();
  if (q0) { input.value = q0; go(); }
})();
