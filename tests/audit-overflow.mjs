/* 横向溢出审计：node tests/audit-overflow.mjs <url> [width]
   用 headless Chrome + CDP 在窄视口里找出所有右边界超出视口的元素。
   需要先启动：chrome --headless=new --remote-debugging-port=9222 --user-data-dir=<tmp>
*/
const url = process.argv[2] || "http://localhost:8099/";
const width = Number(process.argv[3] || 390);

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

await send("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: true });
await send("Page.enable");
await send("Page.navigate", { url });
await new Promise((r) => setTimeout(r, 1800));

const expr = `(() => {
  const w = document.documentElement.clientWidth;
  const out = [];
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    if (r.right > w + 1 && r.width > 0) {
      out.push({ tag: el.tagName.toLowerCase(), cls: (el.className || '').toString().slice(0, 40), right: Math.round(r.right), width: Math.round(r.width) });
    }
  }
  return { docWidth: document.documentElement.scrollWidth, viewport: w, offenders: out.slice(0, 12) };
})()`;
const res = await send("Runtime.evaluate", { expression: expr, returnByValue: true });
console.log(JSON.stringify(res.result.result.value, null, 2));
ws.close();
