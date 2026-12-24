/* ISO country code table — filters rows that are already in the HTML. */
(function () {
  var E = window.etool;
  var input = E.el("#country-q");
  var rows = E.els("#country-rows tr");
  var status = E.el("#country-status");
  var foot = E.el("#country-foot");
  if (!input || !rows.length) return;

  var total = rows.length;
  var q0 = E.initialQuery();
  if (q0) input.value = q0;

  function apply() {
    var q = input.value.trim().toLowerCase();
    var shown = 0;
    for (var i = 0; i < rows.length; i++) {
      var ok = !q || rows[i].getAttribute("data-k").indexOf(q) !== -1;
      rows[i].hidden = !ok;
      if (ok) shown++;
    }
    E.syncQuery(q);
    status.textContent = q
      ? shown + " of " + total + " rows match “" + input.value.trim() + "”. Filtering is local."
      : total + " rows. Filtering happens in your browser.";
    foot.textContent = q
      ? "Matching rows are highlighted in place; clear the box to see all " + total + "."
      : "Showing all " + total + " rows.";
  }

  input.addEventListener("input", E.debounce(apply, 80));
  input.addEventListener("keydown", function (e) { if (e.key === "Escape") { input.value = ""; apply(); } });
  apply();
})();
