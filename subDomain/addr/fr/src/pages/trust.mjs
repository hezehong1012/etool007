/* Pages de confiance : sources des données / confidentialité. */
import { langPath } from "../i18n/index.js";

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

function num(n) {
  return Number(n).toLocaleString("fr-FR");
}

export function buildTrust(manifest, lang) {
  const t = lang.dict.trust;

  const rows = manifest.map((m) => {
    const count = m.rows == null
      ? esc(t.sources.curatedNote)
      : `${num(m.rows)}${m.used_rows != null ? ` <span class="muted">(codes postaux retenus ${num(m.used_rows)})</span>` : ""}`;
    const hash = m.sha256
      ? `<span class="hash">${esc(m.sha256)}</span>`
      : `<span class="muted">${esc(t.sources.curatedNote)}</span>`;
    return `<tr><td>${esc(m.file)}</td><td>${esc(m.title)}</td><td>${count}</td><td>${hash}</td></tr>`;
  }).join("\n");

  const links = [`<li>${esc(t.sources.urlLabels.landing)} : <a href="${esc(manifest[0].landing)}" rel="noopener">${esc(manifest[0].landing)}</a></li>`];
  for (const m of manifest) {
    if (!m.download) continue;
    links.push(`<li>${esc(t.sources.urlLabels.direct)} : <a href="${esc(m.download)}" rel="noopener">${esc(m.download)}</a></li>`);
  }

  const steps = t.sources.verifySteps.map((s) => `<li>${s}</li>`).join("");
  const rules = t.sources.rules.map((r) => `<li>${r}</li>`).join("");
  const builtAt = manifest[0] && manifest[0].built_at ? manifest[0].built_at : "";
  const fetchedNote = t.sources.fetchedNote.replace("{built_at}", esc(builtAt));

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
