/* 关税工具功能回归：node tests/audit-duty.mjs [baseUrl]
   在 headless Chrome（CDP 9222）里真跑一遍页面脚本，断言搜索、行号、计算器结果。
   需要先启动：chrome --headless=new --remote-debugging-port=9222 --user-data-dir=<tmp>
*/
const base = process.argv[2] || "http://localhost:8099";

const list = await (await fetch("http://127.0.0.1:9222/json/list")).json();
const page = list.find((t) => t.type === "page");
if (!page) throw new Error("no page target; start chrome with --remote-debugging-port=9222");

const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let id = 0;
const pending = new Map();
ws.addEventListener("message", (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
});
const send = (method, params = {}) =>
  new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });

const evaluate = async (expression) => {
  const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400));
  return r.result.result.value;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

await send("Page.enable");
await send("Console.enable");
const errors = [];
ws.addEventListener("message", (ev) => {
  const m = JSON.parse(ev.data);
  if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.text);
  if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") {
    errors.push(m.params.args.map((a) => a.value || a.description || "").join(" "));
  }
});
await send("Runtime.enable");

await send("Page.navigate", { url: base + "/tariff/duty-calculator" });
await sleep(1500);

const q = (v) => `(() => {
  const i = document.querySelector('#duty-q');
  i.value = ${JSON.stringify(v)};
  i.dispatchEvent(new Event('input', { bubbles: true }));
})()`;

const waitRows = (ms = 1400) => sleep(ms);

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok, detail });
}

/* 1. 精确子目：6101.20.00 → 行号 15，General 15.9% */
await evaluate(q("6101.20.00"));
await waitRows();
let s = await evaluate(`(() => {
  const rows = [...document.querySelectorAll('#duty-rows tr[data-i]')];
  const d = document.querySelector('#duty-detail');
  return {
    n: rows.length,
    first: rows[0] && rows[0].innerText.replace(/\\s+/g, ' ').trim(),
    detail: d && !d.hidden ? d.innerText.replace(/\\s+/g, ' ').slice(0, 700) : '',
  };
})()`);
check("exact code 6101.20.00 finds rows", s.n >= 1, s.n);
check("row shows source line 15", / 15 /.test(s.first || "") || /\b15\b/.test(s.first || ""), s.first);
check("detail shows 15.9%", /15\.9%/.test(s.detail || ""), s.detail);

/* 2. 计算器：1000 美元 × 15.9% = $159.00 */
s = await evaluate(`(() => {
  const v = document.querySelector('#calc-value');
  v.value = '1000';
  v.dispatchEvent(new Event('input', { bubbles: true }));
  const out = document.querySelector('#calc-out');
  return out.innerText.replace(/\\s+/g, ' ').trim();
})()`);
check("calculator gives 159.00 for 1000 at 15.9%", /\$159\.00/.test(s), s);

/* 3. specific 税率：找一条带 /kg 或 /liter 的行，验证“要数量”和“给数量后数字变化” */
await evaluate(q("2204"));
await waitRows(1600);
s = await evaluate(`(() => {
  const rows = [...document.querySelectorAll('#duty-rows tr[data-i]')];
  let target = null;
  for (const r of rows) {
    const rates = [r.children[2], r.children[3], r.children[4]].map((c) => c ? c.innerText : "");
    if (rates.some((t) => /\\/\\s*(kg|liter|doz|m2|pcs|pair|t)\\b/i.test(t))) { target = r; break; }
  }
  if (!target) return { found: false };
  target.click();
  const val = document.querySelector('#calc-value');
  val.value = '1000'; val.dispatchEvent(new Event('input', { bubbles: true }));
  const qty = document.querySelector('#calc-qty');
  const withoutQty = document.querySelector('#calc-out').innerText.replace(/\\s+/g, ' ');
  if (qty) { qty.value = '500'; qty.dispatchEvent(new Event('input', { bubbles: true })); }
  const withQty = document.querySelector('#calc-out').innerText.replace(/\\s+/g, ' ');
  return { found: true, code: document.querySelector('#duty-detail h3').innerText, withoutQty, withQty };
})()`);
check("specific-rate line asks for a quantity", s.found && /add a quantity|per kg|per liter|per doz/i.test(s.withoutQty || ""), (s.code || "not found") + " | " + (s.withoutQty || ""));
check("quantity changes the number", s.found && s.withQty !== s.withoutQty, (s.withQty || "").slice(0, 160));

/* 4. 章号搜索：61 → 整章 */
await evaluate(q("61"));
await waitRows(1600);
s = await evaluate(`(() => {
  const rows = [...document.querySelectorAll('#duty-rows tr[data-i]')];
  return { n: rows.length, status: document.querySelector('#duty-status').innerText.trim() };
})()`);
check("chapter search 61 returns a capped list", s.n > 100, s.status);

/* 5. 关键词：sweater → headings */
await evaluate(q("sweater"));
await waitRows(1600);
s = await evaluate(`(() => {
  const rows = [...document.querySelectorAll('#duty-rows tr[data-i]')];
  return { n: rows.length, first: rows[0] && rows[0].innerText.replace(/\\s+/g, ' ').trim(), status: document.querySelector('#duty-status').innerText.trim() };
})()`);
check("keyword 'sweater' matches headings", s.n >= 1, s.first + " | " + s.status);

/* 6. 无匹配也不报错 */
await evaluate(q("zzzzqqq"));
await waitRows(900);
s = await evaluate(`document.querySelector('#duty-rows').innerText.replace(/\\s+/g, ' ').trim()`);
check("nonsense keyword shows an empty state", /Nothing matches|No match/i.test(s), s.slice(0, 120));

/* 7. 深链 ?q= */
await send("Page.navigate", { url: base + "/tariff/duty-calculator?q=9021" });
await sleep(1600);
s = await evaluate(`(() => {
  const rows = [...document.querySelectorAll('#duty-rows tr[data-i]')];
  return { n: rows.length, first: rows[0] && rows[0].innerText.replace(/\\s+/g, ' ').trim() };
})()`);
check("deep link ?q=9021 loads chapter 90", s.n > 1, s.first);

check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));

let bad = 0;
for (const r of results) {
  if (!r.ok) bad++;
  console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}${r.ok ? "" : "  →  " + JSON.stringify(r.detail)}`);
}
console.log(`\n${results.length - bad}/${results.length} passed`);
ws.close();
process.exit(bad ? 1 : 0);
