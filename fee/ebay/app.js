/* eBay fee calculator — interactive layer.
   The page is already correct without this file: the builder renders the same result rows and the
   same rate table from fees.js. This script only keeps them in step with the inputs. */
import {
  CATEGORIES,
  getCategory,
  quote,
  resultRows,
  breakEvenItemPrice,
  priceForProfit,
  priceForMargin,
  salesToCoverSubscription,
  money,
  percent,
} from "./fees.js";

const $ = (id) => document.getElementById(id);
const form = $("quote-form");
const rowsEl = $("result-rows");
const netEl = $("net");
const netSubEl = $("net-sub");
const breakEvenEl = $("breakeven");
const targetProfitPriceEl = $("target-profit-price");
const targetMarginPriceEl = $("target-margin-price");
const targetProfitEl = $("targetProfit");
const targetMarginEl = $("targetMargin");
const storeCoverEl = $("store-cover");
const storeInput = $("store");
const storeHint = $("store-hint");
const topRatedInput = $("topRated");
const internationalInput = $("international");
const categorySelect = $("category");

const FIELDS = ["item", "ship", "tax", "cost", "myShip", "adRate", "other", "monthly", "quantity"];

function readInput() {
  const input = {
    category: categorySelect.value,
    store: storeInput.checked,
    topRated: topRatedInput.checked,
    international: internationalInput.checked,
  };
  for (const f of FIELDS) {
    const el = $(f);
    input[f] = el && el.value !== "" ? Number(el.value) : 0;
  }
  if (!(input.quantity >= 1)) input.quantity = 1;
  return input;
}

function rowNode(row) {
  const wrap = document.createElement("div");
  wrap.className = "row" + (row.cls ? " " + row.cls : "");
  const left = document.createElement("span");
  left.textContent = row.label;
  if (row.why) {
    const why = document.createElement("span");
    why.className = "why";
    why.textContent = row.why;
    left.appendChild(why);
  }
  const value = document.createElement("b");
  value.textContent = row.value;
  wrap.append(left, value);
  return wrap;
}

function storeNote(category) {
  storeInput.disabled = !category.store;
  if (!category.store) {
    storeInput.checked = false;
    storeHint.textContent =
      "eBay publishes one schedule for this category on its seller-fee page, so a Store subscription does not change the rate shown here.";
  } else {
    storeHint.textContent = "Uses the Store row of the fee schedule for this category.";
  }
}

function render() {
  const input = readInput();
  const category = getCategory(input.category);
  storeNote(category);

  const q = quote(input);

  netEl.textContent = money(q.profit);
  netEl.classList.toggle("neg", q.profit < 0);

  netSubEl.textContent =
    `${percent(q.margin, 1)} margin on the sale · fees take ${percent(q.effectiveRate, 2)} ` +
    `· you receive ${money(q.proceeds)}`;

  rowsEl.replaceChildren(...resultRows(q).map(rowNode));

  const be = breakEvenItemPrice(input);
  breakEvenEl.textContent = be === null ? "not reachable" : money(be);

  const tp = priceForProfit(input, targetProfitEl ? targetProfitEl.value : 0);
  targetProfitPriceEl.textContent = tp === null ? "not reachable" : money(tp);

  const tm = priceForMargin(input, targetMarginEl ? targetMarginEl.value : 0);
  targetMarginPriceEl.textContent = tm === null ? "not reachable at any price" : money(tm);

  const cover = salesToCoverSubscription(input.monthly, q.profit);
  storeCoverEl.textContent =
    cover === 0 ? "—" : cover === null ? "never at this profit" : `${cover} / month`;
}

form.addEventListener("input", render);
form.addEventListener("change", render);
$("monthly").addEventListener("input", render);
/* The reverse-solve fields sit outside the form, above it in reading order, so they need their
   own listeners. */
for (const el of [targetProfitEl, targetMarginEl]) {
  if (el) {
    el.addEventListener("input", render);
    el.addEventListener("change", render);
  }
}

/* Keep the select honest: it is built from the same list the page is. */
if (categorySelect.options.length !== CATEGORIES.length) {
  categorySelect.replaceChildren(
    ...CATEGORIES.map((c) => {
      const o = document.createElement("option");
      o.value = c.id;
      o.textContent = c.label;
      return o;
    })
  );
}

render();
