/* Browser regression for the eBay fee calculator: drives the real page in headless Chrome and
   asserts that typing changes the numbers the way fees.js says it should.
   The expected values are computed from fees.js rather than typed in, so this file tests the wiring
   between the form and the model, not arithmetic that check.mjs already covers.

   chrome --headless=new --remote-debugging-port=9222 --user-data-dir=<tmp> &
   node tests/serve.mjs 8099 &
   node tests/audit-ebay.mjs http://localhost:8099
*/
import { quote, money, priceForProfit, priceForMargin } from "../fees.js";

const base = process.argv[2] || "http://localhost:8099";
const PORT = process.argv[3] || 9222;

const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
const page = list.find((t) => t.type === "page");
if (!page) throw new Error(`no page target; start chrome with --remote-debugging-port=${PORT}`);

const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let id = 0;
const pending = new Map();
const errors = [];
ws.addEventListener("message", (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) {
    pending.get(m.id)(m);
    pending.delete(m.id);
  }
  if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.text);
  if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") {
    errors.push(m.params.args.map((a) => a.value || a.description || "").join(" "));
  }
});
const send = (method, params = {}) =>
  new Promise((res) => {
    const i = ++id;
    pending.set(i, res);
    ws.send(JSON.stringify({ id: i, method, params }));
  });

const run = async (expression) => {
  const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400));
  return r.result.result.value;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

await send("Page.enable");
await send("Runtime.enable");
await send("Page.navigate", { url: `${base}/fee/ebay` });
await sleep(1200);

const results = [];
const check = (name, ok, detail) => results.push({ name, ok, detail });

const setField = (sel, value) => `(() => {
  const el = document.querySelector(${JSON.stringify(sel)});
  el.value = ${JSON.stringify(String(value))};
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
})()`;
const setStore = (on) => `(() => {
  const el = document.querySelector('#store');
  if (el.checked !== ${on}) el.click();
})()`;
const setToggle = (id, on) => `(() => {
  const el = document.querySelector('#${id}');
  if (el.checked !== ${on}) el.click();
})()`;
const selectCategory = (value) => `(() => {
  const el = document.querySelector('#category');
  el.value = ${JSON.stringify(value)};
  el.dispatchEvent(new Event('change', { bubbles: true }));
})()`;
const snapshot = `(() => ({
  net: document.querySelector('#net').textContent.trim(),
  sub: document.querySelector('#net-sub').textContent.replace(/\\s+/g, ' ').trim(),
  rows: [...document.querySelectorAll('#result-rows .row')].map((r) => r.innerText.replace(/\\s+/g, ' ').trim()),
  breakeven: document.querySelector('#breakeven').textContent.trim(),
  targetProfit: document.querySelector('#target-profit-price').textContent.trim(),
  targetMargin: document.querySelector('#target-margin-price').textContent.trim(),
  cover: document.querySelector('#store-cover').textContent.trim(),
  storeDisabled: document.querySelector('#store').disabled,
  storeChecked: document.querySelector('#store').checked,
}))()`;
const hasRow = (s, label, value) => s.rows.some((r) => r.includes(label) && r.includes(value));

/* Every case starts from a clean sale: only the fields the case cares about are filled. */
async function reset() {
  for (const f of ["#item", "#ship", "#tax", "#cost", "#myShip", "#adRate", "#other", "#monthly"]) {
    await run(setField(f, 0));
  }
  await run(setField("#quantity", 1));
  await run(setStore(false));
  await run(setToggle("topRated", false));
  await run(setToggle("international", false));
  await run(selectCategory("most"));
  await sleep(80);
}

/* 1. the page arrives already calculated, with no JS needed */
let s = await run(snapshot);
const seeded = quote({ item: 45, ship: 6.5, tax: 0, cost: 18, myShip: 5.2 });
check("initial render matches the server-rendered figures", s.net === money(seeded.profit), s.net);
check("the result card arrives filled in", s.rows.length >= 6, String(s.rows.length));

/* 2. a plain $1,200 sale */
await reset();
await run(setField("#item", 1200));
await sleep(100);
s = await run(snapshot);
const a = quote({ item: 1200 });
check("$1,200 sale nets the model's figure", s.net === money(a.profit), `${s.net} vs ${money(a.profit)}`);
check("final value fee row matches the model", hasRow(s, "Final value fee", money(a.fvf)), s.rows.join(" | ").slice(0, 200));

/* 3. Store toggle moves the fee to the Store band */
await run(setStore(true));
await sleep(100);
s = await run(snapshot);
const b = quote({ item: 1200, store: true });
check("Store band is used once the toggle is on", hasRow(s, "Final value fee", money(b.fvf)), s.rows.join(" | ").slice(0, 200));
check("Store toggle stays on", s.storeChecked === true, String(s.storeChecked));

/* 4. a category that steps down above $5,000 */
await reset();
await run(selectCategory("jewelry"));
await run(setField("#item", 6000));
await sleep(100);
s = await run(snapshot);
const c = quote({ category: "jewelry", item: 6000 });
check("jewelry above $5,000 charges the whole sale at 9%", hasRow(s, "Final value fee", money(c.fvf)), s.rows.join(" | ").slice(0, 200));

/* 5. sneakers: 8% and no Store row, no per-order fee */
await reset();
await run(selectCategory("sneakers"));
await run(setField("#item", 200));
await sleep(100);
s = await run(snapshot);
check("sneakers disable the Store toggle", s.storeDisabled === true, String(s.storeDisabled));
check("sneakers charge 8% with no per-order fee", hasRow(s, "Per-order fee", "$0.00"), s.rows.join(" | ").slice(0, 200));
check("break-even is a price", /^\$/.test(s.breakeven), s.breakeven);

/* 6. sales tax raises the fee but not the payout */
await reset();
await run(setField("#item", 100));
await run(setField("#tax", 8));
await sleep(100);
s = await run(snapshot);
const d = quote({ item: 100, tax: 8 });
check("tax is inside the fee base", hasRow(s, "Total sale", money(d.feeBase)), s.rows.join(" | ").slice(0, 200));
check("tax does not inflate the payout", hasRow(s, "You keep", money(d.proceeds)), s.rows.join(" | ").slice(0, 200));

/* 7. the subscription cover appears once a monthly cost is entered */
await reset();
await run(setField("#item", 1000));
await run(setField("#monthly", 21.95));
await sleep(100);
s = await run(snapshot);
const e = quote({ item: 1000 });
const expected = Math.ceil(21.95 / e.profit);
check("subscription cover is a whole number of sales", s.cover === `${expected} / month`, `${s.cover} vs ${expected}`);

/* 8. an empty form does not invent a fee */
await reset();
await sleep(100);
s = await run(snapshot);
check("empty form charges nothing", hasRow(s, "Total eBay fees", "$0.00"), s.rows.join(" | ").slice(0, 200));

check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));

/* 8b. Top Rated Plus: 10% off the final value fee, nothing else */
await reset();
await run(setField("#item", 1200));
await run(setToggle("topRated", true));
await sleep(100);
s = await run(snapshot);
const tr = quote({ item: 1200, topRated: true });
check("Top Rated Plus cuts the final value fee by 10%", hasRow(s, "Final value fee", money(tr.fvf)), s.rows.join(" | ").slice(0, 200));
check("Top Rated Plus does not touch the per-order fee", hasRow(s, "Per-order fee", money(tr.perOrder)), s.rows.join(" | ").slice(0, 200));

/* 8c. international fee */
await reset();
await run(setField("#item", 1200));
await run(setToggle("international", true));
await sleep(100);
s = await run(snapshot);
const it = quote({ item: 1200, international: true });
check("international fee appears at 1.65%", hasRow(s, "International fee", money(it.intl)), s.rows.join(" | ").slice(0, 200));
check("international fee is inside the total", hasRow(s, "Total eBay fees", money(it.totalFees)), s.rows.join(" | ").slice(0, 200));

/* 8d. units: bands per item, per-order fee once */
await reset();
await run(setField("#item", 100));
await run(setField("#quantity", 3));
await sleep(100);
s = await run(snapshot);
const qt = quote({ item: 100, quantity: 3 });
check("three units triple the final value fee", hasRow(s, "Final value fee", money(qt.fvf)), s.rows.join(" | ").slice(0, 200));
check("three units still pay one per-order fee", hasRow(s, "Per-order fee", money(qt.perOrder)), s.rows.join(" | ").slice(0, 200));
check("three units net the model's profit", s.net === money(qt.profit), `${s.net} vs ${money(qt.profit)}`);
await run(setField("#quantity", 1));

/* 8e. reverse solve: target profit and target margin both answer with a price */
await reset();
await run(setField("#ship", 6.5));
await run(setField("#cost", 18));
await run(setField("#myShip", 5.2));
await run(setField("#targetProfit", 40));
await run(setField("#targetMargin", 25));
await sleep(120);
s = await run(snapshot);
const pProfit = priceForProfit({ ship: 6.5, cost: 18, myShip: 5.2 }, 40);
const pMargin = priceForMargin({ ship: 6.5, cost: 18, myShip: 5.2 }, 25);
check("target profit renders the price the model solves for", s.targetProfit === money(pProfit), `${s.targetProfit} vs ${money(pProfit)}`);
check("target margin renders the price the model solves for", s.targetMargin === money(pMargin), `${s.targetMargin} vs ${money(pMargin)}`);
await run(setField("#targetMargin", 30));
await sleep(120);
s = await run(snapshot);
check("either target moves without the other", s.targetMargin === money(priceForMargin({ ship: 6.5, cost: 18, myShip: 5.2 }, 30)), s.targetMargin);
await run(setField("#targetMargin", 0));

/* 9. no horizontal scrolling at phone and tablet widths */
for (const width of [360, 390, 768]) {
  await send("Emulation.setDeviceMetricsOverride", {
    width,
    height: 900,
    deviceScaleFactor: 1,
    mobile: width < 768,
  });
  await sleep(200);
  const m = await run(`(() => {
    const d = document.documentElement;
    const wide = [...document.querySelectorAll('body *')]
      .filter((el) => el.getBoundingClientRect().right > ${width} + 1)
      .slice(0, 3)
      .map((el) => el.tagName.toLowerCase() + (el.className ? '.' + String(el.className).split(' ')[0] : ''));
    return { scroll: d.scrollWidth, client: d.clientWidth, wide };
  })()`);
  check(`no horizontal overflow at ${width}px`, m.scroll <= m.client + 1, `${m.scroll} > ${m.client} · ${m.wide.join(", ")}`);
}
await send("Emulation.clearDeviceMetricsOverride");

let bad = 0;
for (const r of results) {
  if (!r.ok) bad++;
  console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}${r.ok ? "" : "  →  " + JSON.stringify(r.detail)}`);
}
console.log(`\n${results.length - bad}/${results.length} passed`);
ws.close();
process.exit(bad ? 1 : 0);
