/* 信任页：数据出典 / 关于 / 隐私。buildTrust(manifest, lang)。 */
import { langPath } from "../i18n/index.js";

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

export function buildTrust(manifest, lang) {
  const t = lang.dict.trust;
  const [ken, rome, curated] = manifest;
  const sourcesPath = langPath(lang.slug, "sources");

  const lineNo = ken.used_rows > 37129 ? "37129" : "1";
  const usedRows = `${ken.rows.toLocaleString()}（${t.sources.rowUsed} ${ken.used_rows.toLocaleString()}、${t.sources.rowExcluded} ${ken.excluded_rows.toLocaleString()}）`;

  const verifySteps = t.sources.verifySteps
    .map((s) => `<li>${s.replace("{lineNo}", lineNo)}</li>`).join("");
  const rules = t.sources.rules
    .map((r) => `<li>${r.replace("{excluded}", ken.excluded_rows.toLocaleString())}</li>`).join("");
  const fetchedNote = t.sources.fetchedNote.replace("{built_at}", esc(ken.built_at));

  const sources = {
    view: "sources",
    path: langPath(lang.slug, "sources"),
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
<tr><td>${esc(ken.file)}</td><td>${esc(ken.title)}</td><td>${usedRows}</td><td class="hash">${esc(ken.sha256)}</td></tr>
<tr><td>${esc(rome.file)}</td><td>${esc(rome.title)}</td><td>${rome.rows.toLocaleString()}</td><td class="hash">${esc(rome.sha256)}</td></tr>
<tr><td>${esc(curated.file)}</td><td>${esc(curated.title)}</td><td>${curated.rows.toLocaleString()}</td><td class="muted">${t.sources.curatedNote}</td></tr>
</tbody>
</table>
</div>

<h2>${t.sources.h2Url}</h2>
<ul class="source-links">
<li>${t.sources.urlLabels.page}：<a href="${esc(ken.url)}" rel="noopener">${esc(ken.url)}</a></li>
<li>${t.sources.urlLabels.directKj}：<a href="${esc(ken.download)}" rel="noopener">${esc(ken.download)}</a></li>
<li>${t.sources.urlLabels.pageRome}：<a href="${esc(rome.url)}" rel="noopener">${esc(rome.url)}</a></li>
<li>${t.sources.urlLabels.directRome}：<a href="${esc(rome.download)}" rel="noopener">${esc(rome.download)}</a></li>
</ul>
<p class="muted">${fetchedNote}</p>

<h2>${t.sources.h2Verify}</h2>
<ol>${verifySteps}</ol>
<p>${t.sources.verifyTail}</p>

<h2>${t.sources.h2Rules}</h2>
<ul>${rules}</ul>
`,
  };

  const about = {
    view: "about",
    path: langPath(lang.slug, "about"),
    title: t.about.title,
    description: t.about.description,
    content: `
<h1>${t.about.h1}</h1>
<p>${t.about.lead}</p>

<h2>${t.about.h2Why}</h2>
<p>${t.about.pWhy}</p>

<h2>${t.about.h2Data}</h2>
<p>${t.about.pData}<a href="${sourcesPath}">${t.about.pDataLink}</a>${t.about.pDataTail}</p>

<h2>${t.about.h2Position}</h2>
<p>${t.about.pPosition}</p>

<h2>${t.about.h2Contact}</h2>
<p>${t.about.pContact}</p>
`,
  };

  const privacySections = t.privacy.sections
    .map((s) => `<h2>${s.h2}</h2><p>${s.p}</p>`).join("");

  const privacy = {
    view: "privacy",
    path: langPath(lang.slug, "privacy"),
    title: t.privacy.title,
    description: t.privacy.description,
    content: `
<h1>${t.privacy.h1}</h1>
${privacySections}
`,
  };

  return [sources, about, privacy];
}
