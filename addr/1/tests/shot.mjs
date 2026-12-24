/* 窄视口整页截图：node tests/shot.mjs <url> <out.png> [width]
   依赖 headless Chrome 的 --remote-debugging-port=9222。
*/
import { writeFileSync } from "node:fs";
const url = process.argv[2];
const out = process.argv[3];
const width = Number(process.argv[4] || 390);
if (!url || !out) throw new Error("usage: node tests/shot.mjs <url> <out.png> [width]");

const list = await (await fetch("http://127.0.0.1:9222/json/list")).json();
const page = list.find((t) => t.type === "page");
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
await new Promise((r) => setTimeout(r, 2000));
const maxH = Number(process.argv[5] || 0);
const params = { format: "png", captureBeyondViewport: true };
if (maxH) params.clip = { x: 0, y: 0, width, height: maxH, scale: 1 };
const shot = await send("Page.captureScreenshot", params);
writeFileSync(out, Buffer.from(shot.result.data, "base64"));
console.log("saved " + out);
ws.close();
