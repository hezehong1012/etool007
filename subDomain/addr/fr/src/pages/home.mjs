/* Page outil (page centrale). buildHome(sampleHtml, lang). */
import { langPath } from "../i18n/index.js";

export function buildHome(sampleHtml, lang) {
  const t = lang.dict;
  const h = t.home;
  const sourcesPath = langPath(lang, "sources");

  const countOpts = [1, 5, 10, 20].map((n) =>
    `<option value="${n}"${n === 5 ? " selected" : ""}>${n}</option>`
  ).join("");

  const genderOpts = [
    ["random", h.gender.random],
    ["male", h.gender.male],
    ["female", h.gender.female],
  ].map(([v, label]) => `<option value="${v}">${label}</option>`).join("");

  const formatItems = h.format.items.map((it) =>
    `<li><strong>${it.term}</strong> — ${it.text}</li>`).join("");
  const example = h.format.example.map((l) => `<p>${l}</p>`).join("");
  const featureItems = h.features.items.map((x) => `<li>${x}</li>`).join("");
  const faqItems = h.faq.items.map((q) => `<h3>${q.q}</h3><p>${q.a}</p>`).join("");

  const content = `
<section class="tool-hero">
  <div class="tool-hero-text">
    <h1>${h.h1}</h1>
    <p class="lead">${h.lead}</p>
  </div>

  <div class="tool-panel" aria-label="${h.buttons.generate}">
    <div class="control-grid">
      <div class="control">
        <label for="state-select">${h.stateLabel}</label>
        <div class="combo">
          <input type="text" id="state-select" class="combo-input" role="combobox"
            aria-expanded="false" aria-controls="state-list" aria-autocomplete="list"
            autocomplete="off" autocapitalize="off" spellcheck="false">
          <span class="combo-caret" aria-hidden="true">
            <svg width="12" height="12" viewBox="0 0 12 12"><path d="M2.5 4.5 6 8l3.5-3.5"
              fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </span>
          <div class="combo-pop" id="state-pop" hidden>
            <ul class="combo-list" id="state-list" role="listbox" aria-label="${h.stateLabel}"></ul>
            <p class="combo-empty" id="state-empty" hidden></p>
          </div>
        </div>
      </div>
      <div class="control">
        <label for="gender-select">${h.genderLabel}</label>
        <select id="gender-select">${genderOpts}</select>
      </div>
      <div class="control">
        <label for="count-select">${h.countLabel}</label>
        <select id="count-select">${countOpts}</select>
      </div>
    </div>

    <fieldset class="toggle-row">
      <legend>${h.toggleLegend}</legend>
      <label class="switch"><input type="checkbox" id="opt-name" checked><span>${h.toggles.name}</span></label>
      <label class="switch"><input type="checkbox" id="opt-phone" checked><span>${h.toggles.phone}</span></label>
      <label class="switch"><input type="checkbox" id="opt-email"><span>${h.toggles.email}</span></label>
      <label class="switch"><input type="checkbox" id="opt-unit" checked><span>${h.toggles.unit}</span></label>
      <label class="switch"><input type="checkbox" id="opt-oneline"><span>${h.toggles.oneline}</span></label>
    </fieldset>

    <div class="action-row">
      <button type="button" id="gen-btn" class="btn btn-primary btn-lg">${h.buttons.generate}</button>
      <button type="button" id="copy-all" class="btn btn-secondary">${h.buttons.copyAll}</button>
      <button type="button" id="download-json" class="btn btn-ghost">JSON</button>
      <button type="button" id="download-csv" class="btn btn-ghost">CSV</button>
    </div>
  </div>
</section>

<section class="results-section" aria-label="${h.buttons.generate}">
  <div id="results" class="addr-grid" hidden></div>
  <div id="sample-region">
    <h2 class="section-title">${h.sampleTitle}</h2>
    <p class="muted">${h.sampleNote}<a href="${sourcesPath}">${h.sampleNoteLink}</a>${h.sampleNoteTail}</p>
    <div class="addr-grid">${sampleHtml}</div>
  </div>
</section>

<section class="prose">
  <h2>${h.format.h2}</h2>
  <p>${h.format.p}</p>
  <div class="example-box">${example}</div>
  <ul>${formatItems}</ul>
  <p>${h.format.enNote}</p>

  <h2>${h.features.h2}</h2>
  <ul>${featureItems}</ul>

  <h2>${h.source.h2}</h2>
  <p>${h.source.p1}</p>
  <p>${h.source.p2}<a href="${sourcesPath}">${h.source.p2Link}</a>${h.source.p2Tail}</p>

  <h2>${h.notice.h2}</h2>
  <p>${h.notice.p}</p>

  <h2>${h.faq.h2}</h2>
  ${faqItems}
</section>
`;

  return {
    view: "home",
    path: langPath(lang, "home"),
    title: h.title,
    description: h.description,
    content,
    scripts: ["/fr/tools/gen-core.js", "/fr/tools/card-view.js", "/fr/tools/address-gen.js"],
    jsonld: {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: h.jsonldName,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Web",
      offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
      description: h.jsonldDesc,
    },
  };
}
