/* Trust pages: data sources / privacy. UK versions show the archive hash
   and the sampling rule instead of per-file line counts. */
import { langPath } from "../i18n/index.js";

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

function num(n) {
  return Number(n).toLocaleString("en-GB");
}

export function buildTrust(manifest, lang) {
  const t = lang.dict.trust;
  const m = manifest[0];

  const rows = `<tr><td>${esc(m.file)}</td><td>${esc(m.title)}</td><td>${num(m.rows)} <span class="muted">(${num(m.live_rows)} live, ${num(m.used_rows)} kept)</span></td><td><span class="hash">${esc(m.zip_sha256)}</span></td></tr>`;

  const links = [
    `<li>${esc(t.sources.urlLabels.landing)}: <a href="${esc(m.landing)}" rel="noopener">${esc(m.landing)}</a></li>`,
    `<li>${esc(t.sources.urlLabels.direct)}: <a href="${esc(m.download)}" rel="noopener">${esc(m.download)}</a></li>`,
  ];

  const steps = t.sources.verifySteps.map((s) => `<li>${s}</li>`).join("");
  const rules = t.sources.rules.map((r) => `<li>${r}</li>`).join("");
  const fetchedNote = t.sources.fetchedNote.replace("{built_at}", esc(m.built_at || ""));

  const sources = {
    view: "sources",
    path: langPath(lang, "sources"),
    title: t.sources.title,
    description: t.sources.description,
    content: `
<h1>${t.sources.h1}</h1>
<p>${t.sources.intro}</p>

<h2>${t.sources.h2Files}</h2>
<div class="table-wrap">
<table>
<thead><tr><th>${t.sources.th.file}</th><th>${t.sources.th.content}</th><th>${t.sources.th.rows}</th><th>${t.sources.th.sha}</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>
</div>
<p class="muted">Archive size: ${num(m.zip_bytes)} bytes · ${num(m.districts)} postcode districts · sampling seed 20261227.</p>

<h2>${t.sources.h2Url}</h2>
<ul class="source-links">
${links.join("\n")}
</ul>
<p class="muted">${fetchedNote}</p>

<h2>${t.sources.h2Verify}</h2>
<ol>${steps}</ol>

<h2>${t.sources.h2Rules}</h2>
<ul>${rules}</ul>

<h2>${t.sources.h2Missing}</h2>
<p>${t.sources.pMissing1}</p>
<p>${t.sources.pMissing2}</p>
`,
  };

  const privacySections = t.privacy.sections
    .map((s) => `<h2>${s.h2}</h2><p>${s.p}</p>`).join("");

  const privacy = {
    view: "privacy",
    path: langPath(lang, "privacy"),
    title: t.privacy.title,
    description: t.privacy.description,
    noindex: true,
    content: `
<h1>${t.privacy.h1}</h1>
${privacySections}
`,
  };

  return [sources, privacy];
}
