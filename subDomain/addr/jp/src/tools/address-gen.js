/* address-gen.js —— ブラウザ側の DOM 操作。
   辞書はビルド時に差し込まれる window.__I18N__ から読み取る。 */
import {
  makeRng, generateMany, toPlainText, toExportJSON,
} from "./gen-core.js";
import { renderCard } from "./card-view.js";

const T = window.__I18N__ || {
  js: { randomPref: "Random (nationwide)", prefCount: "{name} ({n})", copied: "Copied", genFail: "Generation failed: ", initFail: "Initialization failed: " },
  card: { badge: "KEN_ALL.CSV line {n}", copy: "Copy", tooltip: "Physical line in the official CSV." },
};

const els = {
  pref: document.getElementById("pref-select"),
  gender: document.getElementById("gender-select"),
  count: document.getElementById("count-select"),
  name: document.getElementById("opt-name"),
  phone: document.getElementById("opt-phone"),
  email: document.getElementById("opt-email"),
  building: document.getElementById("opt-building"),
  romaji: document.getElementById("opt-romaji"),
  btn: document.getElementById("gen-btn"),
  copyAll: document.getElementById("copy-all"),
  dlJson: document.getElementById("download-json"),
  dlCsv: document.getElementById("download-csv"),
  results: document.getElementById("results"),
  samples: document.getElementById("sample-region"),
};

let prefectures = null;
let names = null;
const chunkCache = new Map();
let current = [];

async function loadJSON(path) {
  const res = await fetch(path, { cache: "no-cache" });
  if (!res.ok) throw new Error(path + " HTTP " + res.status);
  return res.json();
}

async function loadChunk(code) {
  if (!chunkCache.has(code)) {
    chunkCache.set(code, await loadJSON("/jp/data/addr/" + code + ".json"));
  }
  return chunkCache.get(code);
}

/* ランダム選択時は件数 n で重み付けして都道府県を選ぶ */
function chooseWeightedPref() {
  const total = prefectures.reduce((s, p) => s + p.n, 0);
  let r = Math.random() * total;
  for (const p of prefectures) {
    r -= p.n;
    if (r <= 0) return p.c;
  }
  return prefectures[0].c;
}

function readOpts() {
  return {
    pref: els.pref.value,
    gender: els.gender.value,
    count: parseInt(els.count.value, 10),
    withName: els.name.checked,
    withPhone: els.phone.checked,
    withEmail: els.email.checked,
    withBuilding: els.building.checked,
    withRomaji: els.romaji.checked,
  };
}

function render(list) {
  current = list;
  els.results.innerHTML = list.map((a, i) => renderCard(a, i, els.romaji.checked, T.card)).join("");
  els.samples.hidden = true;
  els.results.hidden = false;
}

async function handleGenerate() {
  const o = readOpts();
  const code = o.pref === "random" ? chooseWeightedPref() : o.pref;
  const chunk = await loadChunk(code);
  const seed = (crypto.getRandomValues(new Uint32Array(1)))[0];
  const rng = makeRng(seed);
  render(generateMany(rng, chunk, names, {
    gender: o.gender, withName: o.withName, withPhone: o.withPhone,
    withEmail: o.withEmail, withBuilding: o.withBuilding,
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
  const head = "no,postal,address_ja,address_en,source_line\n";
  const body = list.map((a, i) => [
    i + 1,
    a.postal,
    a.jpLines.join(" "),
    a.rmLines.join(", "),
    a.sourceLine,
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
  els.romaji.addEventListener("change", () => {
    els.results.querySelectorAll(".addr-rm").forEach((n) => {
      n.hidden = !els.romaji.checked;
    });
  });
  els.copyAll.addEventListener("click", async () => {
    if (!current.length) return;
    await copyText(toPlainText(current));
    flash(els.copyAll, T.js.copied);
  });
  els.dlJson.addEventListener("click", () => {
    if (current.length) downloadBlob("jp-addresses.json", toExportJSON(current), "application/json");
  });
  els.dlCsv.addEventListener("click", () => {
    if (current.length) downloadBlob("jp-addresses.csv", toCSV(current), "text/csv");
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
  [prefectures, names] = await Promise.all([
    loadJSON("/jp/data/prefectures.json"),
    loadJSON("/jp/data/names.json"),
  ]);
  els.pref.innerHTML =
    '<option value="random">' + T.js.randomPref + "</option>" +
    prefectures.map((p) =>
      '<option value="' + p.c + '">' +
      T.js.prefCount.replace("{name}", p.pref).replace("{n}", p.n) + "</option>").join("");
  bind();
}

init().catch((e) => {
  els.results.textContent = T.js.initFail + e.message;
  els.results.hidden = false;
});
