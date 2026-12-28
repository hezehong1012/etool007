/* address-gen.js —— 浏览器侧 DOM 操作。
   词典由构建期注入的 window.__I18N__ 提供；数据文件按 /us/ 前缀加载。 */
import {
  makeRng, generateMany, toPlainText, toExportJSON,
} from "./gen-core.js";
import { renderCard } from "./card-view.js";
import { mountCombo } from "./combobox.js";
import { REGION_ORDER, groupOf } from "./regions.js";

const BASE = "/us";

const T = window.__I18N__ || {
  js: {
    randomState: "Random (all states)", stateMeta: "{n} ZCTAs",
    noMatch: "No matching state",
    copied: "Copied", genFail: "Generation failed: ", initFail: "Initialization failed: ",
  },
  card: { badge: "ZCTA file line {n}", badgeCounty: "County file line {n}", copy: "Copy" },
};

const els = {
  state: document.getElementById("state-select"),
  gender: document.getElementById("gender-select"),
  count: document.getElementById("count-select"),
  name: document.getElementById("opt-name"),
  phone: document.getElementById("opt-phone"),
  email: document.getElementById("opt-email"),
  unit: document.getElementById("opt-unit"),
  oneline: document.getElementById("opt-oneline"),
  btn: document.getElementById("gen-btn"),
  copyAll: document.getElementById("copy-all"),
  dlJson: document.getElementById("download-json"),
  dlCsv: document.getElementById("download-csv"),
  results: document.getElementById("results"),
  samples: document.getElementById("sample-region"),
};

let states = null;
let assets = null;
const chunkCache = new Map();
let current = [];

async function loadJSON(path) {
  const res = await fetch(path, { cache: "no-cache" });
  if (!res.ok) throw new Error(path + " HTTP " + res.status);
  return res.json();
}

async function loadChunk(code) {
  if (!chunkCache.has(code)) {
    chunkCache.set(code, await loadJSON(BASE + "/data/addr/" + code + ".json"));
  }
  return chunkCache.get(code);
}

/* 随机州：按各州 ZIP 条数加权，避免小州被过度代表 */
function chooseWeightedState() {
  const total = states.reduce((s, p) => s + p.n, 0);
  let r = Math.random() * total;
  for (const p of states) {
    r -= p.n;
    if (r <= 0) return p.c;
  }
  return states[0].c;
}

function readOpts() {
  return {
    state: els.state.dataset.code || "random",
    gender: els.gender.value,
    count: parseInt(els.count.value, 10),
    withName: els.name.checked,
    withPhone: els.phone.checked,
    withEmail: els.email.checked,
    withUnit: els.unit.checked,
    withOneLine: els.oneline.checked,
  };
}

function render(list) {
  current = list;
  els.results.innerHTML = list
    .map((a, i) => renderCard(a, i, els.oneline.checked, T.card)).join("");
  els.samples.hidden = true;
  els.results.hidden = false;
}

async function handleGenerate() {
  const o = readOpts();
  const code = o.state === "random" ? chooseWeightedState() : o.state;
  const chunk = await loadChunk(code);
  const seed = (crypto.getRandomValues(new Uint32Array(1)))[0];
  const rng = makeRng(seed);
  render(generateMany(rng, chunk, assets, {
    gender: o.gender, withName: o.withName, withPhone: o.withPhone,
    withEmail: o.withEmail, withUnit: o.withUnit,
  }, o.count));
}

function downloadBlob(name, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

function toCSV(list) {
  const head = "no,name,street,city,state,zip,county,one_line,phone,email,place_rel_line,county_rel_line\n";
  const body = list.map((a, i) => [
    i + 1,
    a.person ? a.person.full : "",
    a.streetFull,
    a.city,
    a.state,
    a.zip,
    a.county,
    a.oneLine,
    a.phone || "",
    a.email || "",
    a.sourceFile === "place" ? a.sourceLine : "",
    a.sourceCountyLine,
  ].map((v) => '"' + String(v).replace(/"/g, '""') + '"').join(",")).join("\n");
  return head + body;
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch (e) {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
}

function flash(btn, label) {
  const old = btn.textContent;
  btn.textContent = label;
  btn.disabled = true;
  setTimeout(() => { btn.textContent = old; btn.disabled = false; }, 1200);
}

function bind() {
  els.btn.addEventListener("click", () => handleGenerate().catch((e) => {
    els.results.textContent = T.js.genFail + e.message;
  }));
  els.oneline.addEventListener("change", () => {
    els.results.querySelectorAll(".addr-alt").forEach((n) => {
      n.hidden = !els.oneline.checked;
    });
  });
  els.copyAll.addEventListener("click", async () => {
    if (!current.length) return;
    await copyText(toPlainText(current));
    flash(els.copyAll, T.js.copied);
  });
  els.dlJson.addEventListener("click", () => {
    if (current.length) downloadBlob("us-addresses.json", toExportJSON(current), "application/json");
  });
  els.dlCsv.addEventListener("click", () => {
    if (current.length) downloadBlob("us-addresses.csv", toCSV(current), "text/csv");
  });
  els.results.addEventListener("click", async (ev) => {
    const btn = ev.target.closest(".copy-one");
    if (!btn) return;
    const card = btn.closest(".addr-card");
    const idx = parseInt(card.dataset.idx, 10);
    await copyText(toPlainText([current[idx]]));
    flash(btn, T.js.copied);
  });
}

async function init() {
  const [statesJson, names, streets] = await Promise.all([
    loadJSON(BASE + "/data/states.json"),
    loadJSON(BASE + "/data/names.json"),
    loadJSON(BASE + "/data/streets.json"),
  ]);
  states = statesJson;
  const stateNames = {};
  for (const s of states) stateNames[s.abbr] = s.name;
  assets = { names, streets, stateNames };

  /* 州下拉：可搜索 + 按人口普查区分组（见 tools/regions.js） */
  const items = states.map((s) => ({
    value: s.c,
    label: s.name,
    meta: T.js.stateMeta.replace("{n}", s.n),
    abbr: s.abbr,
    name: s.name,
  }));
  const groups = [{ items: [{ value: "random", label: T.js.randomState }] }];
  for (const region of REGION_ORDER) {
    const list = items.filter((it) => groupOf(it.abbr) === region)
      .sort((a, b) => a.name.localeCompare(b.name));
    if (list.length) groups.push({ label: region, items: list });
  }
  mountCombo({
    input: els.state,
    pop: document.getElementById("state-pop"),
    list: document.getElementById("state-list"),
    empty: document.getElementById("state-empty"),
    groups,
    noMatch: T.js.noMatch,
  });
  bind();
}

init().catch((e) => {
  els.results.textContent = T.js.initFail + e.message;
  els.results.hidden = false;
});
