/* 来源、方法与隐私页。这三页是站点置信度的支点，不写营销话术。 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SRC = dirname(fileURLToPath(import.meta.url));
const B = join(SRC, "..", "..", "data", "build");
const airports = JSON.parse(readFileSync(join(B, "airports.json"), "utf8"));

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const n = (v) => Number(v).toLocaleString("en-US");

const jfk = airports.find((a) => a.iata === "JFK");

function pageLD(type, name, path, desc) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": type, "@id": "https://etool007.com" + path, url: "https://etool007.com" + path, name, description: desc, inLanguage: "en", isPartOf: { "@id": "https://etool007.com/#site" } },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "etool007", item: "https://etool007.com/" },
          { "@type": "ListItem", position: 2, name, item: "https://etool007.com" + path },
        ],
      },
    ],
  };
}

const sources = {
  path: "/sources",
  title: "Sources and spot checks — every dataset behind etool007",
  desc: "The full list of datasets etool007 serves: upstream URL, licence, row count, retrieval date and SHA-256, plus a worked example of checking one row by line number.",
  jsonld: pageLD("WebPage", "Sources and spot checks", "/sources", "Dataset index with licences, hashes and a worked row check."),
  body: ({ manifest, totalRows, last }) => `
<div class="wrap">
  <section class="hero">
    <p class="eyebrow">provenance</p>
    <h1>Sources, licences and how to check a row</h1>
    <p class="lead">${n(totalRows)} rows across ${manifest.length} public files. This page is the index to all of them: where each file came from, under what licence, when it was retrieved, and how to verify any single row yourself.</p>
  </section>

  <section class="section">
    <div class="prose">
      <h2>Datasets in use</h2>
      <p>Built ${esc(last)}. The SHA-256 identifies the exact file that was parsed; a differing hash upstream means the source changed after this build.</p>
    </div>
    <div class="result-shell">
      <div class="table-scroll">
        <table class="data">
          <thead><tr><th>Dataset</th><th>Rows</th><th>Licence</th><th>Retrieved</th><th>SHA-256</th></tr></thead>
          <tbody>
            ${manifest.map((m) => `<tr>
              <td><a href="${esc(m.url)}" rel="nofollow noopener">${esc(m.title)}</a><br><span class="muted" style="font-size:.82rem">${esc(m.file)} · <a href="${esc(m.download)}" rel="nofollow noopener">direct download</a></span></td>
              <td class="num">${n(m.rows)}</td>
              <td>${esc(m.license)}</td>
              <td class="code">${esc(m.built_at)}</td>
              <td class="code" style="font-size:.74rem">${esc(m.sha256.slice(0, 32))}…</td>
            </tr>`).join("\n            ")}
          </tbody>
        </table>
      </div>
      <div class="table-foot">Full hashes are in <code>/data/manifest.json</code>, served with the site.</div>
    </div>
  </section>

  <section class="section">
    <div class="narrow prose">
      <h2>Worked example: check one airport row by hand</h2>
      <p>Take JFK. The lookup returns IATA <code>JFK</code>, ICAO <code>KJFK</code>, New York, United States, and says the record sits at source line <b>${jfk ? jfk.l : "—"}</b>.</p>
      <ol>
        <li>Download <a href="https://cdn.jsdelivr.net/gh/datasets/airport-codes@master/data/airport-codes.csv" rel="nofollow noopener">airport-codes.csv</a>.</li>
        <li>Optional but recommended: hash it. It should still match the SHA-256 in the table above; if the project has published a new commit since this build, the line number will drift.</li>
        <li>Go to line ${jfk ? jfk.l : "—"}. The row starts with <code>${jfk ? esc(jfk.icao) : "KJFK"}</code> in the <code>ident</code> column and contains <code>${jfk ? esc(jfk.iata) : "JFK"}</code> in <code>iata_code</code>.</li>
        <li>Compare the name, municipality and coordinates. They should match the detail panel exactly, because the panel prints the parsed fields without transformation.</li>
      </ol>
      <p>If a row does not match, that is a bug on this site, not a difference of opinion. The correction route is on the <a href="/about">about page</a>.</p>

      <h2>Worked example: check one tariff row</h2>
      <p>The tariff tool is denser, so the same test in one line. Ask for <a href="/tariff/duty-calculator?q=6101.20.00"><code>6101.20.00</code></a>, and the detail panel says source line <b>15</b> of <code>chapter-61.json</code>.</p>
      <ol>
        <li>Download that chapter file from the link in the panel — it is the USITC export, saved byte for byte.</li>
        <li>Go to line 15. The record begins with <code>"htsno" : "6101.20.00"</code>, then <code>"indent" : "1"</code>, then the description <code>Of cotton</code>.</li>
        <li>Read <code>general</code>, <code>special</code> and <code>other</code> from the following lines. They are the strings the page prints as General, Special and Column 2; the page does not reformat rates.</li>
        <li>Hash the file and compare it with the SHA-256 in the tariff page's provenance block. A match proves the line numbering applies to the file you are holding.</li>
      </ol>

      <h2>What “line” means for each format</h2>
      <ul>
        <li><b>CSV files</b> (airports, countries): line 1 is the header. Records start at line 2, and the number shown is the physical line in the file.</li>
        <li><b>GeoNames postal files</b>: tab-separated, no header, so line 1 is already a record.</li>
        <li><b>IANA TLD list</b>: comment lines begin with <code>#</code>; the line number is the physical line, comments included.</li>
        <li><b>USITC tariff export</b>: one JSON file per chapter, pretty-printed with the records separated by a <code>}, {</code> line. The line number is where that record's object starts, so line 15 of <code>chapter-61.json</code> is the first field of <code>"htsno" : "6101.20.00"</code>.</li>
      </ul>

      <h2>Licence obligations, in plain terms</h2>
      <ul>
        <li><b>GeoNames postal data — CC BY 4.0.</b> Reuse allowed, including commercially, with attribution to GeoNames. If you republish the postal rows, keep the credit.</li>
        <li><b>Airport codes and country codes — public domain.</b> The datasets repositories dedicate the compiled data to the public domain. The underlying facts come from OurAirports and from ISO/ITU/UN registries respectively.</li>
        <li><b>IANA TLD list.</b> Published by IANA for public use; the list itself is a factual record of the root zone.</li>
        <li><b>USITC tariff schedule — US Government work.</b> The HTS is prepared by the US International Trade Commission and is not subject to copyright in the United States (17 U.S.C. §105). It is reproduced here with the revision name in the manifest, unedited apart from dropping heading-only rows that carry no code and re-keying the fields.</li>
      </ul>
      <p>ISO 3166 and ISO 4217 are standards; the codes themselves are facts, but the official publications are not reproduced here. Currency names and country names in the table come from the open dataset, not from ISO's paid documents.</p>
    </div>
  </section>

  <section class="section">
    <div class="narrow prose">
      <h2>Datasets deliberately not used</h2>
      <p>Some obvious sources are excluded on licensing grounds, and the exclusion is recorded so the gap is visible rather than quietly filled with scraped values.</p>
      <ul>
        <li><b>SWIFT BIC directory.</b> Its terms prohibit copying and bulk redistribution. Bank identifier lookups will use GLEIF LEI records plus a published BIC mapping, or not ship at all.</li>
        <li><b>WCO HS Explanatory Notes, ISO standard texts, CAS registry names.</b> Licensed publications; not reproduced.</li>
        <li><b>Postal operator address files.</b> Commercial in the US, Canada and the UK, so no street-level validation is offered.</li>
        <li><b>Live flight and customs clearance feeds.</b> Either rate-limited or terms-restricted; the ones that are usable will be added as separate tools only after the licence review.</li>
      </ul>
    </div>
  </section>
</div>`,
};

const about = {
  path: "/about",
  title: "About etool007 — who builds it and how the data is assembled",
  desc: "How etool007 is built: the pipeline from public dataset to page, what is automated and what is edited by hand, how often data refreshes, and how to report a wrong value.",
  jsonld: pageLD("AboutPage", "About etool007", "/about", "Who runs etool007, how the data pipeline works, and how corrections are handled."),
  body: ({ manifest, totalRows, last }) => `
<div class="wrap">
  <section class="hero">
    <p class="eyebrow">method</p>
    <h1>How this site is built, and what to do when a value is wrong</h1>
    <p class="lead">etool007 is a small reference-tools site run by an independent developer. It exists because most lookup pages cannot be checked: they show a number without saying which file, which version, or which row it came from.</p>
  </section>

  <section class="section">
    <div class="narrow prose">
      <h2>Who runs it</h2>
      <p>etool007 is operated by an independent software developer based in Shenzhen, China, working on data and backend systems. The site began as an internal habit: whenever a lookup was needed, the answer got written down along with its source. Publishing it simply makes the same trail visible to everyone.</p>
      <p>There is no editorial team, no advertising network and no sponsored placement. Tools are free and require no account.</p>

      <h2>How a dataset becomes a page</h2>
      <ol>
        <li><b>Fetch.</b> Raw files are downloaded from the upstream project on a schedule — IANA for TLDs, the datasets repositories for airports and country codes, GeoNames for postal data. The exact download URL is recorded per file.</li>
        <li><b>Hash and count.</b> Each file is hashed with SHA-256 and its row count recorded, so a later build can prove whether the upstream changed.</li>
        <li><b>Parse with line numbers.</b> Records are extracted without rewriting the source line counter. Every row keeps the physical line it came from.</li>
        <li><b>Build static HTML.</b> Pages are generated as plain HTML with the reference content already present. Search runs in the browser against JSON, so the site works without a database and your queries stay on your machine.</li>
        <li><b>Check.</b> A build-time test asserts one title, one h1, a self-referencing canonical, a valid sitemap and resolvable internal links; a smoke test exercises each lookup against known codes.</li>
      </ol>

      <h2>What is automated, and what is written by hand</h2>
      <p>The tables, counts and derived summaries are generated by the build script from the datasets — no human retypes a row. The explanatory text on each page is written and edited by the operator, and it is specific to that page rather than spun from a template: why UK is not an ISO code, why a ZIP point is not a boundary, how ICAO prefixes encode region.</p>
      <p>Language models are used the way a spell-checker and a drafting assistant are used: to propose wording, never to invent facts. Any sentence that states a number, a rule or a date is checked against the dataset or the published standard before it ships.</p>

      <h2>Freshness</h2>
      <p>Data is rebuilt monthly. The footer date and the SHA-256 list on the <a href="/sources">sources page</a> change only when a file actually changes, so the date is evidence rather than decoration. Current build: ${esc(last)}, ${n(totalRows)} rows from ${manifest.length} files.</p>

      <h2>Reporting a wrong value</h2>
      <p>If a row contradicts the source file, that is a defect and it will be fixed. Open an issue at <a href="https://github.com/hezehong1012/etool007/issues" rel="nofollow noopener">github.com/hezehong1012/etool007/issues</a> with the page URL, the code you looked up, and the source line number shown in the detail panel. Corrections that trace to a named source are applied in the next build; corrections from personal experience without a source are recorded but not silently applied.</p>
      <p>If the upstream dataset is wrong, say so as well — the fix belongs there, and this site will pick it up on the next rebuild.</p>

      <h2>Why there are so few pages</h2>
      <p>Each tool is one page that answers a whole class of queries, rather than thousands of pages that repeat the same sentence with a different code. Bulk near-duplicate pages are both poor search results and poor products. When a new dataset is added, it gets its own page with its own explanation — not a template clone.</p>
    </div>
  </section>
</div>`,
};

const privacy = {
  path: "/privacy",
  title: "Privacy — what etool007 does and does not collect",
  desc: "etool007 runs lookups in your browser, sets no tracking cookies and requires no account. What the server sees, and what it does not.",
  jsonld: pageLD("WebPage", "Privacy", "/privacy", "What etool007 collects: no cookies, no analytics, client-side lookups."),
  body: () => `
<div class="wrap">
  <section class="hero">
    <p class="eyebrow">privacy</p>
    <h1>Privacy: the short version is that lookups stay in your browser</h1>
    <p class="lead">No account, no tracking cookies, no advertising pixels, no third-party scripts.</p>
  </section>

  <section class="section">
    <div class="narrow prose">
      <h2>What happens when you use a tool</h2>
      <p>The reference data is downloaded as static JSON and the search runs locally in JavaScript. The code you type is not sent to the server, not logged by the application and not stored. The only requests are for the page itself and the dataset file.</p>
      <p>Because the lookup is client-side, the URL may carry your query in the <code>q</code> parameter so a result can be shared. That parameter is written by your browser and is visible to anyone you send the link to; clearing it removes the query.</p>

      <h2>What the hosting layer sees</h2>
      <p>Pages are served by Cloudflare. Like any web server it processes the request: IP address, user agent, requested path and timestamp, kept in Cloudflare's logs for security and abuse prevention under their retention policy. This site does not add analytics scripts on top of that, and does not build profiles from those logs.</p>

      <h2>Cookies and storage</h2>
      <p>No cookies are set by this site. Nothing is written to local storage. The only browser state involved is the URL you are on.</p>

      <h2>Email</h2>
      <p>If you write to the address on the <a href="/about">about page</a>, the message and your address are kept only as long as needed to answer it.</p>

      <h2>Children, marketing, third parties</h2>
      <p>The site is a reference utility with no accounts and no user-generated content. There are no advertising or affiliate scripts, so no third party receives your behaviour from these pages. Outbound links to source datasets go to their own sites, which have their own policies.</p>

      <h2>Changes</h2>
      <p>If the data flow changes — for example a server-side API is added — this page will be updated before that feature ships.</p>
    </div>
  </section>
</div>`,
};

export const trustPages = [sources, about, privacy];
