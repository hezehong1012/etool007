/* 工具页与首页内容。文案原则：
   - 只写能从数据集或公开标准核实的事实；不确定的写不确定
   - 每页结构不同（表格/分区/字段说明各有侧重），不做同一模板换词
*/
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SRC = dirname(fileURLToPath(import.meta.url));
const B = join(SRC, "..", "..", "data", "build");
const read = (p) => JSON.parse(readFileSync(join(B, p), "utf8"));

const countries = read("countries.json");
const airports = read("airports.json");
const tlds = read("tlds.json");
const prefixes = read("postal/prefixes.json");
const postalIndex = read("postal/index.json");
const postalTotal = Object.values(postalIndex).reduce((a, v) => a + v.count, 0);

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const n = (v) => Number(v).toLocaleString("en-US");

const ccTLD = tlds.filter((t) => t.k === "cc");
const gTLD = tlds.filter((t) => t.k === "g");
const idnTLD = tlds.filter((t) => t.k === "idn");
const largeAirports = airports.filter((a) => a.type === "large_airport");

/* cc TLD -> country name, so a search for "japan" still finds .jp */
const tldCountry = {};
for (const c of countries) {
  const k = String(c.tld || "").replace(/^\./, "").toLowerCase();
  if (k && !tldCountry[k]) tldCountry[k] = c.name;
}

/* 抽检表：页面上直接给出行号，用户可回到原始文件核对 */
function prov(m, file) {
  const d = m.find((x) => x.file === file);
  if (!d) return "";
  return `<div class="prov">
  <h3>Where this table comes from</h3>
  <dl>
    <dt>dataset</dt><dd>${esc(d.title)}</dd>
    <dt>upstream</dt><dd><a href="${esc(d.url)}" rel="nofollow noopener">${esc(d.url)}</a></dd>
    <dt>download used</dt><dd><a href="${esc(d.download)}" rel="nofollow noopener">${esc(d.download)}</a></dd>
    <dt>license</dt><dd>${esc(d.license)}</dd>
    <dt>rows used</dt><dd>${n(d.rows)}</dd>
    <dt>retrieved</dt><dd>${esc(d.built_at)}</dd>
    <dt>sha256</dt><dd>${esc(d.sha256)}</dd>
  </dl>
  <p style="margin:10px 0 0">${esc(d.note)} The “source line” on each result is the line number in that same file, counting from 1 and including header or comment lines, so you can download the file and jump straight to the row.</p>
</div>`;
}

function faqBlock(items) {
  return `<section class="section">
  <div class="narrow prose">
    <h2>Questions people actually ask</h2>
    ${items.map(([q, a]) => `<h3>${esc(q)}</h3><p>${a}</p>`).join("\n")}
  </div>
</section>`;
}

function faqLD(items, url) {
  return {
    "@type": "FAQPage",
    "@id": url + "#faq",
    mainEntity: items.map(([q, a]) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a.replace(/<[^>]+>/g, "") },
    })),
  };
}

function crumb(name, path) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "etool007", item: "https://etool007.com/" },
      { "@type": "ListItem", position: 2, name, item: "https://etool007.com" + path },
    ],
  };
}

/* ---------------- home ---------------- */
const home = {
  path: "/",
  title: "etool007 — reference lookups with a visible source line",
  desc: "Postal codes, ISO country codes, airport codes and top-level domains, served from public datasets. Every row shows the file and line it came from.",
  jsonld: {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": "https://etool007.com/#site",
        url: "https://etool007.com/",
        name: "etool007",
        description: "Reference data lookups that show the source line behind every row.",
        inLanguage: "en",
      },
      {
        "@type": "Organization",
        "@id": "https://etool007.com/#org",
        name: "etool007",
        url: "https://etool007.com/about",
      },
    ],
  },
  body: ({ manifest, totalRows, last }) => `
<div class="wrap">
  <section class="hero">
    <p class="eyebrow">reference data · traceable rows</p>
    <h1>Look it up once. Then check the row yourself.</h1>
    <p class="lead">Five lookups over public datasets: postal codes, ISO country codes, airport codes, top-level domains and the US tariff schedule. Each result carries the source file and the exact line it came from, so a number here can be traced back to the original file instead of taken on faith.</p>
    <div class="hero-meta">
      <div><b>${n(totalRows)}</b>rows served</div>
      <div><b>${manifest.length}</b>public source files</div>
      <div><b>${n(airports.length)}</b>airport codes</div>
      <div><b>${last}</b>last data rebuild</div>
    </div>
  </section>

  <section class="section">
    <div class="section-head"><h2>Live tools</h2><span class="count">5 tools · ${manifest.length} datasets loaded</span></div>
    <div class="grid">
      <a class="card" href="/tariff/duty-calculator">
        <span class="kicker">tariff</span>
        <h3>US HTS lookup and duty calculator</h3>
        <p>Search all 99 chapters of the tariff schedule, read the General, Special and Column 2 rates as printed, and compute duty on a value and quantity.</p>
        <div class="stat">${n(htsIndex.reduce((a, c) => a + c.n, 0))} code rows · ${htsIndex.length} chapters</div>
      </a>
      <a class="card" href="/geo/postal-code-lookup">
        <span class="kicker">postal</span>
        <h3>Postal code lookup</h3>
        <p>Type a US ZIP, a Canadian FSA or a UK outward code. Get the place, admin area, county and a representative coordinate.</p>
        <div class="stat">${n(postalTotal)} codes · US · CA · GB</div>
      </a>
      <a class="card" href="/ids/country-code-lookup">
        <span class="kicker">countries</span>
        <h3>ISO country codes</h3>
        <p>Alpha-2, alpha-3 and numeric codes together with dial prefix, currency, capital, TLD and time zones.</p>
        <div class="stat">${n(countries.length)} countries and territories</div>
      </a>
      <a class="card" href="/ids/airport-code-lookup">
        <span class="kicker">aviation</span>
        <h3>Airport code lookup</h3>
        <p>Three-letter IATA to four-letter ICAO, with airport name, city, country and coordinates.</p>
        <div class="stat">${n(airports.length)} codes · ${n(largeAirports.length)} large airports</div>
      </a>
      <a class="card" href="/ids/tld-directory">
        <span class="kicker">domains</span>
        <h3>Top-level domains</h3>
        <p>Every TLD in the IANA root zone, tagged country-code, generic or internationalised (punycode).</p>
        <div class="stat">${n(tlds.length)} TLDs · ${n(ccTLD.length)} country-code</div>
      </a>
    </div>
  </section>

  <section class="section">
    <div class="narrow prose">
      <h2>How the paper trail works</h2>
      <p>Most lookup sites ask you to trust a value. This one is built so you do not have to. Three things make a row checkable:</p>
      <ol>
        <li><b>The source file is named, with a hash.</b> Every dataset page lists the upstream URL, the licence, the retrieval date, the row count and the SHA-256 of the file that was parsed. The <a href="/sources">sources page</a> collects all of them in one table.</li>
        <li><b>Each record keeps its line number.</b> Open a result and the panel shows “source line” — that is the physical line in the original file. Download the same file, jump to the line, and the row should match field for field.</li>
        <li><b>Nothing is computed in secret.</b> Where a page derives something from the data (the ZIP first-digit table, for example), the derivation is described on the page so you can recompute it.</li>
      </ol>
      <p>When a value cannot be checked against a named source, it does not go on this site.</p>
    </div>
  </section>

  <section class="section">
    <div class="narrow prose">
      <h2>In build, not yet live</h2>
      <p>These are planned tools whose data is either blocked or needs a licence review. They are listed so you know what is coming; none of them is published as a thin placeholder page.</p>
      <ul>
        <li><b>EU TARIC and UK Trade Tariff.</b> Both have public web interfaces; bulk reuse needs a check of their terms first.</li>
        <li><b>NAICS / SIC industry codes.</b> Census publishes the structure; the classifier files need a stable download location.</li>
        <li><b>Bank identifiers.</b> SWIFT's BIC directory forbids bulk copying, so the plan is GLEIF LEI data plus a BIC mapping, not the BIC directory itself.</li>
      </ul>
      <p>Contact details and the correction process are on the <a href="/about">about page</a>.</p>
    </div>
  </section>

  ${faqBlock([
    ["What makes this different from a random lookup site?", "Each record carries the line number it came from in a named, hashed source file, and the licence for that file is stated on the page. You can reproduce any value without trusting this site."],
    ["Why only five tools?", "Because five are done properly. Publishing dozens of near-duplicate pages — one per code, one per city, one per tariff line — is exactly the pattern search engines treat as low-value bulk content. The lookup stays on one page per question instead, and the whole tariff schedule lives behind a single searchable page rather than 29,875 separate ones."],
    ["Is the data fresh?", "The footer shows the build date. Datasets are refreshed from their upstream sources on a monthly cadence, and the date moves only when the files actually change."],
    ["Can I use the data in my own product?", "The licences differ per dataset and are listed on the sources page: public domain for airports and country codes, CC BY 4.0 for GeoNames postal data, IANA's terms for the TLD list. Attribution requirements are stated per file."],
  ])}
</div>` };

/* ---------------- postal ---------------- */
const postalFaq = [
  ["Why does the coordinate not sit on the street?", "GeoNames stores a representative point per place, not a delivery boundary. For a US ZIP that point is usually the town centre or post office locality. Use it for regional work, not for routing a vehicle to a door."],
  ["What happened to the rest of my postcode?", "This dataset holds one granularity per country. US codes are full five-digit ZIPs; Canadian codes stop at the three-character forward sortation area (K1A 0B1 → K1A); UK codes stop at the outward code (SW1A 1AA → SW1A). Typing the longer form still works — it is truncated and the result is labelled with the code that was actually matched."],
  ["What is the difference between ZIP and ZIP+4?", "A US ZIP is five digits and identifies a delivery area. ZIP+4 adds four digits that narrow it to a block face or a building. This dataset is five-digit; the extra four digits are not carried."],
  ["Why is my Canadian code missing?", "The Canadian file lists 1,657 forward sortation areas, not every address. A miss means the FSA is absent from GeoNames, not that the code is invalid."],
  ["Does a valid postcode mean the address is real?", "No. A postcode identifies an area, not a mailbox. Address validation needs the street-level record from the postal operator, which is not public data in most countries."],
];

const postal = {
  path: "/geo/postal-code-lookup",
  title: "Postal code lookup — US ZIP, Canadian FSA, UK outward code",
  desc: "Look up a US ZIP, a Canadian forward sortation area or a UK outward code: place name, state or province, county, coordinates and the GeoNames source line.",
  scripts: ["postal.js"],
  jsonld: {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        name: "Postal code lookup",
        url: "https://etool007.com/geo/postal-code-lookup",
        applicationCategory: "ReferenceApplication",
        operatingSystem: "Any",
        browserRequirements: "Requires JavaScript for the lookup; the table below works without it.",
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        description: "US ZIP, Canadian and UK postcode lookup over GeoNames postal data, with source line numbers.",
        isAccessibleForFree: true,
      },
      crumb("Postal code lookup", "/geo/postal-code-lookup"),
      faqLD(postalFaq, "https://etool007.com/geo/postal-code-lookup"),
    ],
  },
  body: ({ manifest, last }) => {
    const us = prefixes.US || [];
    const ca = prefixes.CA || [];
    const gb = prefixes.GB || [];
    return `<div class="wrap">
  <section class="hero">
    <p class="eyebrow">postal · US · CA · GB</p>
    <h1>Postal code lookup: US ZIP, Canadian FSA and UK outward code</h1>
    <p class="lead">Enter a code to see the place it belongs to, the state or province, the county where the source provides one, and a representative coordinate. Each country is held at the granularity the dataset actually has — five-digit ZIPs, three-character Canadian FSAs, UK outward codes — and each row keeps its line number in the GeoNames file.</p>
  </section>

  <section class="section" style="padding-top:26px">
    <div class="tool" id="postal-tool">
      <div class="tool-bar">
        <div class="seg" role="group" aria-label="Choose country">
          <button type="button" data-country="US" aria-pressed="true">United States</button>
          <button type="button" data-country="CA" aria-pressed="false">Canada</button>
          <button type="button" data-country="GB" aria-pressed="false">United Kingdom</button>
        </div>
        <div class="search">
          <input id="postal-q" type="search" inputmode="text" autocomplete="off" spellcheck="false"
                 placeholder="90210 · K1A · SW1A" aria-label="Postal code">
        </div>
      </div>
      <div class="meta-line">
        <span id="postal-status">Pick a country, then type a code. Nothing leaves your browser.</span>
      </div>
      <div class="result-shell">
        <div class="table-scroll">
          <table class="data">
            <thead><tr><th>Code</th><th>Place</th><th>State / province</th><th class="hide-sm">County</th><th>Source line</th></tr></thead>
            <tbody id="postal-rows"><tr><td colspan="5" class="empty">Results appear here.</td></tr></tbody>
          </table>
        </div>
        <div class="table-foot" id="postal-foot">Exact match first, then prefix matches, capped at 200 rows.</div>
      </div>
      <div class="detail" id="postal-detail" hidden></div>
    </div>
  </section>

  <section class="section">
    <div class="narrow prose">
      <h2>What one result actually tells you</h2>
      <p>The table is deliberately plain, because a postal lookup usually answers one of three questions: which town is this code in, which county do I file it under, and roughly where is it. The detail panel adds the fields that matter when you are checking rather than browsing:</p>
      <ul>
        <li><b>Place</b> — the locality name as GeoNames records it, which may be a suburb or a former municipality rather than the post office name.</li>
        <li><b>Admin area</b> — US state, Canadian province, or UK country/region, plus the short code used by the source (for example <code>US-CA</code>).</li>
        <li><b>County</b> — present for US and UK rows, often blank for Canada.</li>
        <li><b>Coordinate</b> — a representative latitude/longitude, not a boundary.</li>
        <li><b>Source line</b> — the physical line in the downloaded file, so the row can be re-checked by hand.</li>
      </ul>

      <h2>How each country formats its codes</h2>
      <p>The table shows both the full national format and the level this dataset stores, because they are not the same thing. A lookup site that silently pretends to hold unit-level postcodes is worse than one that states its granularity.</p>
      <table>
        <thead><tr><th>Country</th><th>Full format</th><th>Held here</th><th>Example</th></tr></thead>
        <tbody>
          <tr><td>United States</td><td>5 digits, optional +4</td><td>Five-digit ZIP</td><td><code>90210</code></td></tr>
          <tr><td>Canada</td><td>Letter-digit-letter digit-letter-digit</td><td>Forward sortation area only</td><td><code>K1A</code> (from K1A 0B1)</td></tr>
          <tr><td>United Kingdom</td><td>Outward code, space, inward code</td><td>Outward code only</td><td><code>SW1A</code> (from SW1A 1AA)</td></tr>
        </tbody>
      </table>
      <p>In all three systems the code identifies an area rather than a building. In the UK the unit postcode can cover one side of a street; here the outward code covers the district, which is why one query can return several rows — SW1, for example, resolves to Pimlico, Belgravia and Buckingham Palace as separate records.</p>
    </div>
  </section>

  <section class="section">
    <div class="prose">
      <h2>Where the codes in this dataset actually sit</h2>
      <p>Instead of asserting which states a ZIP range “should” cover, the table below counts the rows that exist in the file, grouped by first character. It is recomputed at build time from the same data the lookup uses, so it is a description of the dataset rather than a claim about postal geography.</p>
      <h3>United States — ZIP first digit</h3>
      <table>
        <thead><tr><th>First digit</th><th>Rows</th><th>States with the most codes</th></tr></thead>
        <tbody>
          ${us.map((r) => `<tr><td class="code">${esc(r.d)}</td><td class="num">${n(r.count)}</td><td>${r.states.map((s) => `${esc(s.name)} (${n(s.count)})`).join(" · ")}</td></tr>`).join("\n          ")}
        </tbody>
      </table>
      <h3>Canada — first letter of the forward sortation area</h3>
      <table>
        <thead><tr><th>First letter</th><th>Rows</th><th>Provinces with the most codes</th></tr></thead>
        <tbody>
          ${ca.map((r) => `<tr><td class="code">${esc(r.d)}</td><td class="num">${n(r.count)}</td><td>${r.states.map((s) => `${esc(s.name)} (${n(s.count)})`).join(" · ")}</td></tr>`).join("\n          ")}
        </tbody>
      </table>
      <h3>United Kingdom — first letter of the outward code</h3>
      <table>
        <thead><tr><th>First letter</th><th>Rows</th><th>Areas with the most codes</th></tr></thead>
        <tbody>
          ${gb.map((r) => `<tr><td class="code">${esc(r.d)}</td><td class="num">${n(r.count)}</td><td>${r.states.map((s) => `${esc(s.name)} (${n(s.count)})`).join(" · ")}</td></tr>`).join("\n          ")}
        </tbody>
      </table>
    </div>
  </section>

  <section class="section">
    <div class="narrow prose">
      <h2>Limits worth knowing before you rely on a hit</h2>
      <ul>
        <li><b>Points, not polygons.</b> A ZIP that spans three towns gets one point. Do not use it to decide which town an address belongs to at the margins.</li>
        <li><b>Coverage differs by country.</b> ${n(postalIndex.US.count)} US codes, ${n(postalIndex.CA.count)} Canadian and ${n(postalIndex.GB.count)} UK codes. Canada is noticeably thinner than the other two.</li>
        <li><b>Codes change.</b> The US Postal Service retires and adds ZIPs; Royal Mail terminates postcodes for demolished addresses. A hit proves the code existed at the upstream file's date, nothing more.</li>
        <li><b>No address validation.</b> A valid postcode does not prove a street address exists. That needs the operator's address file, which is commercial data in all three countries.</li>
        <li><b>Attribution.</b> The postal rows come from GeoNames under CC BY 4.0; if you republish them, credit GeoNames.</li>
      </ul>
      <p>Data rebuilt ${esc(last)}. The lookup runs entirely in the browser: your queries are not sent anywhere, which also means nothing is logged.</p>
    </div>
    ${prov(manifest, "US.txt")}
    ${prov(manifest, "GB.txt")}
  </section>

  ${faqBlock(postalFaq)}
</div>`;
  },
};

/* ---------------- countries ---------------- */
const countryFaq = [
  ["Is UK a valid ISO country code?", "No. The ISO 3166-1 alpha-2 code for the United Kingdom is GB, and the alpha-3 code is GBR. UK is a reserved combination used by the United Kingdom itself, which is why the country-code top-level domain is .uk while the ISO code stays GB. Systems that key on ISO codes and receive UK will usually reject it."],
  ["Why does the numeric code look shorter than three digits?", "Leading zeros matter. Afghanistan is 004, not 4. Many spreadsheets drop the zeros when a column is typed as a number, which breaks joins against UN and statistical datasets. This page stores the padded form."],
  ["Does every territory have its own code?", "Mostly. ISO 3166-1 covers 249 officially assigned entries, including dependencies such as Aruba (AW) and Puerto Rico (PR) that are separate from their parent state. Kosovo is the well-known exception: XK is widely used but not an officially assigned ISO code."],
  ["Is the European Union a country code?", "No. EU is an exceptionally reserved code, not a country. For trade and statistics it appears as a grouping, but it does not stand in for a country in ISO 3166-1."],
];

const country = {
  path: "/ids/country-code-lookup",
  title: "ISO country codes — alpha-2, alpha-3, numeric, dial and currency",
  desc: "All 249 ISO 3166-1 country codes with alpha-2, alpha-3 and numeric forms, plus dial prefix, currency, capital, TLD and time zones. Filterable, with source lines.",
  scripts: ["country.js"],
  jsonld: {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        name: "ISO country code lookup",
        url: "https://etool007.com/ids/country-code-lookup",
        applicationCategory: "ReferenceApplication",
        operatingSystem: "Any",
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        description: "ISO 3166-1 alpha-2, alpha-3 and numeric country codes with dial codes, currencies and time zones.",
        isAccessibleForFree: true,
      },
      crumb("Country code lookup", "/ids/country-code-lookup"),
      faqLD(countryFaq, "https://etool007.com/ids/country-code-lookup"),
    ],
  },
  body: ({ manifest }) => `
<div class="wrap">
  <section class="hero">
    <p class="eyebrow">identifiers · ISO 3166-1 · ISO 4217</p>
    <h1>Country codes: the three ISO forms, plus dial and currency</h1>
    <p class="lead">Every officially assigned ISO 3166-1 entry in one table — two-letter, three-letter and numeric codes side by side with the ITU dialling prefix, ISO 4217 currency, capital, ccTLD and time zones. Filter by any column.</p>
  </section>

  <section class="section" style="padding-top:26px">
    <div class="tool" id="country-tool">
      <div class="tool-bar">
        <div class="search">
          <input id="country-q" type="search" autocomplete="off" spellcheck="false"
                 placeholder="Japan · JP · JPN · 392 · 81 · JPY" aria-label="Filter countries">
        </div>
      </div>
      <div class="meta-line"><span id="country-status">${n(countries.length)} rows. Filtering happens in your browser.</span></div>
      <div class="result-shell">
        <div class="table-scroll">
          <table class="data">
            <thead><tr>
              <th>A-2</th><th>A-3</th><th>Numeric</th><th>Country</th><th>Dial</th><th>Currency</th><th>Capital</th><th>TLD</th><th>Source line</th>
            </tr></thead>
            <tbody id="country-rows">
              ${countries.map((c) => `<tr data-k="${esc([c.a2, c.a3, c.num, c.name, c.official, c.dial, c.cur, c.curName, c.capital, c.tld, c.continent, c.langs].join(" ").toLowerCase())}">
                <td class="code">${esc(c.a2)}</td>
                <td class="code">${esc(c.a3)}</td>
                <td class="code muted">${esc(String(c.num).padStart(3, "0"))}</td>
                <td>${esc(c.name)}</td>
                <td class="code">+${esc(c.dial || "—")}</td>
                <td class="code">${esc(c.cur || "—")}</td>
                <td>${esc(c.capital || "—")}</td>
                <td class="code">${esc(c.tld || "—")}</td>
                <td class="code muted">${c.l}</td>
              </tr>`).join("\n              ")}
            </tbody>
          </table>
        </div>
        <div class="table-foot" id="country-foot">Showing all ${n(countries.length)} rows.</div>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="narrow prose">
      <h2>Three codes, three jobs</h2>
      <p>ISO 3166-1 assigns three separate representations to the same place, and mixing them up is the most common cause of a broken join, a rejected address form or a country that silently disappears from a report.</p>
      <table>
        <thead><tr><th>Form</th><th>Length</th><th>Example</th><th>Where you meet it</th></tr></thead>
        <tbody>
          <tr><td>Alpha-2</td><td>2 letters</td><td><code>JP</code></td><td>Country-code TLDs, ISO 3166-2 subdivisions, payment and address forms, most APIs.</td></tr>
          <tr><td>Alpha-3</td><td>3 letters</td><td><code>JPN</code></td><td>Machine-readable passports, ISO 4217 currency reference, bibliographic and statistical exchange.</td></tr>
          <tr><td>Numeric</td><td>3 digits</td><td><code>392</code></td><td>UN statistics and M49 groupings; immune to language, which is why statistical agencies prefer it.</td></tr>
        </tbody>
      </table>
      <p>The table above also carries the ITU dialling prefix (E.164 country code), the ISO 4217 currency, the capital city and the IANA time zone list. Those columns belong to different registries and are maintained separately — a currency change, for instance, does not alter the ISO country code.</p>

      <h2>Four traps that break data pipelines</h2>
      <ol>
        <li><b>Leading zeros in numeric codes.</b> Stored as integers, 004 becomes 4 and no longer matches UN data. Keep the column as text.</li>
        <li><b>UK versus GB.</b> The ISO code is GB. The domain is .uk. Forms and CRMs that accept UK will fail validation against ISO.</li>
        <li><b>Territories are separate entries.</b> Puerto Rico is PR, not US; Greenland is GL, not DK; Hong Kong is HK. Aggregating by “country” without deciding how to treat territories produces numbers that differ from official statistics.</li>
        <li><b>Withdrawn and reserved codes.</b> Yugoslavia (YU), Serbia and Montenegro (CS) and Zaire (ZR) are gone. Historic records still contain them, so a lookup table that only holds current codes will drop those rows silently.</li>
      </ol>
    </div>
  </section>

  <section class="section">
    <div class="narrow prose">
      <h2>What the columns mean</h2>
      <ul>
        <li><b>Dial</b> — the country calling code without the leading plus, as recorded in the ITU assignment. NANP territories share the North American prefix and add their own digit.</li>
        <li><b>Currency</b> — the ISO 4217 alphabetic code in circulation for the territory. Where a country uses a foreign currency the table shows that currency, not a local one.</li>
        <li><b>TLD</b> — the country-code top-level domain, which is not always the alpha-2 code (GB → .uk).</li>
        <li><b>Source line</b> — the row in the country-codes CSV this record was read from.</li>
      </ul>
      <p>Coordinates, subdivisions and postcode formats deliberately live elsewhere: this table is about the identifier, not the geography. For postcodes see the <a href="/geo/postal-code-lookup">postal lookup</a>.</p>
    </div>
    ${prov(manifest, "country-codes.csv")}
  </section>

  ${faqBlock(countryFaq)}
</div>`,
};

/* ---------------- airports ---------------- */
const exampleCodes = ["JFK", "LAX", "ORD", "ATL", "LHR", "CDG", "FRA", "AMS", "MAD", "IST", "DXB", "DOH", "SIN", "HKG", "PVG", "PEK", "NRT", "HND", "ICN", "BKK", "SYD", "AKL", "GRU", "JNB", "CAI", "MEX", "YYZ", "DEL"];
const examples = exampleCodes.map((c) => airports.find((a) => a.iata === c)).filter(Boolean);

const airportFaq = [
  ["Why does the same city show several airport codes?", "Because the code identifies an airport, not a city. London has Heathrow (LHR), Gatwick (LGW), Stansted (STN) and others; Tokyo has Haneda (HND) and Narita (NRT). Booking systems use a separate city code to cover all of them, which is not part of this dataset."],
  ["Can an IATA code be reused?", "Yes. IATA codes are allocated on request and can be reassigned after an airport closes or changes name, which is why an old three-letter code can point somewhere unexpected in historic records. The airport name and coordinates in the row are the tie-breaker, not the code alone."],
  ["What is the difference between IATA and ICAO codes?", "IATA codes are three letters and are driven by airline and ticketing needs. ICAO codes are four letters, with the first letter or pair denoting a region, and are used in flight planning and weather reports. Both appear in the table: the ident column is the ICAO form."],
  ["Does this show whether a flight is running?", "No. The dataset is static reference data — airports, codes and coordinates. No schedules, delays or operational status are included."],
];

const airport = {
  path: "/ids/airport-code-lookup",
  title: "Airport code lookup — IATA and ICAO codes with city and country",
  desc: "Search 9,052 airport codes: three-letter IATA, four-letter ICAO, airport name, city, country and coordinates, with the source line for every row.",
  scripts: ["airport.js"],
  jsonld: {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        name: "Airport code lookup",
        url: "https://etool007.com/ids/airport-code-lookup",
        applicationCategory: "ReferenceApplication",
        operatingSystem: "Any",
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        description: "Lookup of IATA and ICAO airport codes with airport name, city, country and coordinates.",
        isAccessibleForFree: true,
      },
      crumb("Airport code lookup", "/ids/airport-code-lookup"),
      faqLD(airportFaq, "https://etool007.com/ids/airport-code-lookup"),
    ],
  },
  body: ({ manifest }) => `
<div class="wrap">
  <section class="hero">
    <p class="eyebrow">aviation · IATA · ICAO</p>
    <h1>Airport codes: IATA, ICAO, city and country in one lookup</h1>
    <p class="lead">Search ${n(airports.length)} airports by three-letter IATA code, four-letter ICAO identifier, name or city. Each result includes coordinates and the line it occupies in the source file.</p>
  </section>

  <section class="section" style="padding-top:26px">
    <div class="tool" id="airport-tool">
      <div class="tool-bar">
        <div class="search">
          <input id="airport-q" type="search" autocomplete="off" spellcheck="false"
                 placeholder="JFK · EGLL · Heathrow · Tokyo" aria-label="Search airport codes">
        </div>
      </div>
      <div class="meta-line"><span id="airport-status">Loading the airport index…</span></div>
      <div class="result-shell">
        <div class="table-scroll">
          <table class="data">
            <thead><tr><th>IATA</th><th>ICAO</th><th>Airport</th><th class="hide-sm">City</th><th class="hide-sm">Country</th><th class="hide-sm">Type</th><th>Source line</th></tr></thead>
            <tbody id="airport-rows">
              <tr><td colspan="7" class="empty">Loading…</td></tr>
            </tbody>
          </table>
        </div>
        <div class="table-foot" id="airport-foot">Showing a starting set of major airports; the full index loads when you type.</div>
      </div>
      <div class="detail" id="airport-detail" hidden></div>
    </div>
    <noscript><p class="note"><b>JavaScript is off.</b> The lookup needs it. The reference table of major airports below still works.</p></noscript>
  </section>

  <section class="section">
    <div class="prose">
      <h2>Major airports, straight from the dataset</h2>
      <p>These rows are printed into the page at build time, so they are readable without JavaScript. They are the same records the search returns, including the source line.</p>
      <table>
        <thead><tr><th>IATA</th><th>ICAO</th><th>Airport</th><th>City</th><th>Country</th></tr></thead>
        <tbody>
          ${examples.map((a) => `<tr><td class="code">${esc(a.iata)}</td><td class="code">${esc(a.icao)}</td><td>${esc(a.name)}</td><td>${esc(a.city)}</td><td class="code">${esc(a.cc)}</td></tr>`).join("\n          ")}
        </tbody>
      </table>
    </div>
  </section>

  <section class="section">
    <div class="narrow prose">
      <h2>Two code systems that look alike and behave differently</h2>
      <table>
        <thead><tr><th></th><th>IATA</th><th>ICAO</th></tr></thead>
        <tbody>
          <tr><td>Length</td><td>3 letters</td><td>4 letters</td></tr>
          <tr><td>Assigned by</td><td>IATA, on airline and ticketing request</td><td>ICAO, by state, following a regional prefix plan</td></tr>
          <tr><td>Typical use</td><td>Tickets, baggage tags, reservations</td><td>Flight plans, METAR and TAF weather reports, ATC</td></tr>
          <tr><td>Reuse</td><td>Can be reassigned</td><td>Tied to the location and rarely changes</td></tr>
        </tbody>
      </table>
      <p>ICAO identifiers are structured: the first letter identifies a region, so <code>K</code> covers the contiguous United States, <code>EG</code> the United Kingdom, <code>RJ</code> Japan and <code>ZB</code> China. That is why a four-letter code tells you roughly where the airport is even before you look it up — and why the two systems cannot be converted into each other without a table.</p>

      <h2>Reading the result row</h2>
      <ul>
        <li><b>Type</b> — the source classifies airports as large, medium or small. A small field with an IATA code is usually a regional airport whose code appears in booking systems.</li>
        <li><b>Coordinates</b> — decimal degrees from the source's point for the airport reference point, not a runway threshold.</li>
        <li><b>Country</b> — ISO alpha-2 of the state the airport sits in. Cross-reference it with the <a href="/ids/country-code-lookup">country code table</a> when you need names or currencies.</li>
        <li><b>Source line</b> — the row in <code>airport-codes.csv</code>. The file has ${n(86586)} lines; only rows with a non-empty IATA code are kept here (${n(airports.length)}).</li>
      </ul>

      <h2>What is deliberately missing</h2>
      <p>No city codes, no terminal maps, no live status, no airline routes. Each of those is a different dataset with different licensing, and mixing them into one page would make the provenance claim untrue. If you need an airport's weather, the ICAO identifier is what you paste into a METAR service.</p>
    </div>
    ${prov(manifest, "airport-codes.csv")}
  </section>

  ${faqBlock(airportFaq)}
</div>`,
};

/* ---------------- TLDs ---------------- */
const tldFaq = [
  ["How many top-level domains are there?", "${N} entries in the IANA root zone at the last rebuild: ${CC} two-letter country-code domains, ${G} generic domains, and ${I} internationalised domains that appear as punycode beginning with xn--."],
  ["Does a TLD existing mean I can register under it?", "No. The IANA list proves the domain exists in the root zone. Registration policy is set by each registry: some country-code domains are open to anyone, others require residency or a local presence, and some are effectively closed."],
  ["What is a punycode TLD?", "An internationalised domain rendered in ASCII. For example the Arabic TLD امارات appears in the root zone as xn--mgbaam7a8h. Browsers display the local script; DNS and certificates use the xn-- form."],
  ["Why is the country-code domain for the United Kingdom .uk rather than .gb?", "Because the ccTLD assignment predates strict ISO alignment and the UK kept its reserved UK combination for the domain. .gb exists in the root zone but is not used for registration."],
];

const tld = {
  path: "/ids/tld-directory",
  title: "TLD list — every top-level domain in the IANA root zone",
  desc: "Complete IANA top-level domain list: 248 country-code TLDs, generic TLDs and internationalised punycode domains, filterable, with source line references.",
  scripts: ["tld.js"],
  jsonld: {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        name: "TLD directory",
        url: "https://etool007.com/ids/tld-directory",
        applicationCategory: "ReferenceApplication",
        operatingSystem: "Any",
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        description: "Filterable list of all IANA top-level domains, tagged country-code, generic or internationalised.",
        isAccessibleForFree: true,
      },
      crumb("TLD directory", "/ids/tld-directory"),
      faqLD(tldFaq.map(([q, a]) => [q, a.replace("${N}", n(tlds.length)).replace("${CC}", n(ccTLD.length)).replace("${G}", n(gTLD.length)).replace("${I}", n(idnTLD.length))]), "https://etool007.com/ids/tld-directory"),
    ],
  },
  body: ({ manifest }) => `
<div class="wrap">
  <section class="hero">
    <p class="eyebrow">domains · IANA root zone</p>
    <h1>Top-level domains: every entry in the IANA root zone</h1>
    <p class="lead">${n(tlds.length)} top-level domains — ${n(ccTLD.length)} country-code, ${n(gTLD.length)} generic and ${n(idnTLD.length)} internationalised. Filter by name or by kind. The country-code list below is printed in full, so it can be read and cited without JavaScript.</p>
  </section>

  <section class="section" style="padding-top:26px">
    <div class="tool" id="tld-tool">
      <div class="tool-bar">
        <div class="seg" role="group" aria-label="Filter by kind">
          <button type="button" data-kind="cc" aria-pressed="true">Country-code</button>
          <button type="button" data-kind="g" aria-pressed="false">Generic</button>
          <button type="button" data-kind="idn" aria-pressed="false">IDN</button>
          <button type="button" data-kind="all" aria-pressed="false">All</button>
        </div>
        <div class="search">
          <input id="tld-q" type="search" autocomplete="off" spellcheck="false" placeholder="jp · museum · xn--" aria-label="Filter top-level domains">
        </div>
      </div>
      <div class="meta-line"><span id="tld-status">${n(ccTLD.length)} country-code TLDs · type a code such as jp, or a country name.</span></div>
      <div class="result-shell">
        <div class="table-scroll">
          <table class="data">
            <thead><tr><th>TLD</th><th>Kind</th><th>Length</th><th>Source line</th></tr></thead>
            <tbody id="tld-rows">
              ${ccTLD.map((t) => `<tr data-k="${esc((t.t + " " + (tldCountry[t.t] || "")).toLowerCase())}" data-kind="${t.k}"><td class="code">.${esc(t.t)}</td><td>${t.k === "cc" ? "country-code" : t.k === "g" ? "generic" : "IDN"}</td><td class="num">${t.t.length}</td><td class="code muted">${t.l}</td></tr>`).join("\n              ")}
            </tbody>
          </table>
        </div>
        <div class="table-foot" id="tld-foot">Showing ${n(ccTLD.length)} country-code domains.</div>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="narrow prose">
      <h2>Three kinds of TLD, one root zone</h2>
      <p>The IANA list is the authoritative record of what exists at the top of the DNS. It says nothing about who may register a name, what it costs, or whether the registry is open — those are policies of individual operators.</p>
      <ul>
        <li><b>Country-code (ccTLD)</b> — two letters, delegated to a country or territory. ${n(ccTLD.length)} of them. Policy varies wildly: .de and .uk are open to registrants worldwide through accredited registrars, while others require local presence.</li>
        <li><b>Generic (gTLD)</b> — everything else in ASCII, from the original .com, .net and .org to later rounds such as .app, .dev and .museum. ${n(gTLD.length)} entries.</li>
        <li><b>Internationalised (IDN)</b> — ${n(idnTLD.length)} domains in non-Latin scripts, stored as punycode beginning with <code>xn--</code>. Browsers show the script form; DNS sees the ASCII form.</li>
      </ul>

      <h2>Using this list correctly</h2>
      <ol>
        <li><b>For validation, do not hard-code.</b> The root zone changes — new gTLDs are delegated and a handful are retired. Pull the IANA file on a schedule instead of pasting this table into a regex.</li>
        <li><b>Separate existence from registration.</b> “.example exists” and “example.example is available” are different questions; only a registry or registrar can answer the second.</li>
        <li><b>Watch the difference between a ccTLD and an attributed use.</b> Some country-code domains are marketed globally (.io, .ai, .tv) even though they belong to a territory. Treating them as geography gives wrong results.</li>
        <li><b>IDN needs normalisation.</b> Compare punycode after lowercasing and converting with IDNA, otherwise two visually identical domains look different to your code.</li>
      </ol>
    </div>
    ${prov(manifest, "tlds-alpha-by-domain.txt")}
  </section>

  ${faqBlock(tldFaq.map(([q, a]) => [q, a.replace("${N}", n(tlds.length)).replace("${CC}", n(ccTLD.length)).replace("${G}", n(gTLD.length)).replace("${I}", n(idnTLD.length))]))}
</div>`,
};

/* ---------------- tariff (US HTS) ---------------- */
let htsIndex = [];
let htsMeta = null;
try {
  htsIndex = read("hts/index.json");
  htsMeta = read("hts/_meta.json");
} catch (e) {
  htsIndex = [];
}

const htsFaq = [
  ["Is the number this calculator prints the duty I will actually pay?", "No. It is the rate printed on one HTS line, applied to the value and quantity you type. The entry summary adds the merchandise processing fee, any Section 301 or Section 232 duties, anti-dumping or countervailing duties where cases exist, and it deducts preferential treatment only if the origin rule in the HTS General Notes is satisfied. Use the figure to size a landed cost, not to file an entry."],
  ["Why does it ask for a quantity as well as a value?", "Because many lines carry a specific or compound duty — 8.4¢/kg, or 4.4¢/kg plus 8.5%. Those cannot be computed from value alone. Enter the quantity in the unit the line prints (kg, dozen, litre, m²). Without it the calculator reports the ad valorem part only and says so."],
  ["What do the two-letter codes in the Special column mean?", "They are program codes defined in the HTS General Notes, not country codes the site has mapped for you. AU is the Australia FTA, KR the Korea FTA, S the Singapore FTA, and so on, but whether a shipment qualifies depends on the product-specific rule of origin, documentation and direct-shipment conditions. This page prints the codes exactly as the schedule does and does not infer eligibility from a country name."],
  ["Why do some rates say “The duty provided in the applicable subheading + 25%”?", "Chapter 99 imposes additional duties by reference to the subheading that would otherwise apply. Resolving that reference needs the full classification of the goods, so the calculator refuses to compute it and shows the printed text instead. Chapter 99 lines are included in the data because they are part of the schedule, not because they can be arithmetic."],
  ["How do I check a single row?", "Every result shows a source line number. Download that chapter's JSON from the link in the detail panel, go to the line, and the record should match field for field; the SHA-256 of the exact file parsed is listed in the provenance block on this page and on the sources page."],
];

const htsChapters = htsIndex.map((c) => c);
const htsRows = htsMeta ? htsMeta.total_rows : 0;
const htsRecords = htsMeta ? htsMeta.chapters.reduce((a, c) => a + (c.records || 0), 0) : 0;

const duty = {
  path: "/tariff/duty-calculator",
  title: "US HTS lookup and duty calculator — 2026 tariff schedule",
  desc: "Look up a US HTS code across all 99 chapters, read the General, Special and Column 2 rates as printed, and compute duty on a value and quantity.",
  scripts: ["duty.js"],
  jsonld: {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        name: "US HTS lookup and duty calculator",
        url: "https://etool007.com/tariff/duty-calculator",
        applicationCategory: "ReferenceApplication",
        operatingSystem: "Any",
        browserRequirements: "Requires JavaScript for the lookup; the chapter index below works without it.",
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        description: "Harmonized Tariff Schedule of the United States, all chapters, with printed rates and a duty calculator that shows its arithmetic.",
        isAccessibleForFree: true,
      },
      crumb("HTS duty calculator", "/tariff/duty-calculator"),
      faqLD(htsFaq, "https://etool007.com/tariff/duty-calculator"),
    ],
  },
  body: ({ manifest, last }) => `<div class="wrap">
  <section class="hero">
    <p class="eyebrow">tariff · HTS ${htsMeta ? esc(htsMeta.release) : "2026"} · 99 chapters</p>
    <h1>US HTS lookup and duty calculator</h1>
    <p class="lead">The full Harmonized Tariff Schedule, ${n(htsRows)} code rows across 99 chapters, taken from USITC's own machine-readable export. Each row keeps the line it sits on in the downloaded file, and the calculator shows the arithmetic instead of hiding it behind a single number.</p>
    <div class="hero-meta">
      <div><b>${n(htsRows)}</b>code rows</div>
      <div><b>${n(htsRecords)}</b>records incl. headings</div>
      <div><b>99</b>chapters</div>
      <div><b>${esc(last)}</b>last data rebuild</div>
    </div>
  </section>

  <section class="section" style="padding-top:26px">
    <div class="tool" id="duty-tool">
      <div class="tool-bar">
        <div class="search">
          <input id="duty-q" type="search" inputmode="text" autocomplete="off" spellcheck="false"
                 placeholder="6101.20.00 · 6101 · sweater" aria-label="HTS code or product word">
        </div>
      </div>
      <div class="meta-line">
        <span id="duty-status">Type a code to search by prefix, or a word to search headings. Nothing leaves your browser.</span>
      </div>
      <div class="result-shell">
        <div class="table-scroll">
          <table class="data">
            <thead><tr><th>HTS code</th><th>Description</th><th class="hide-sm">General</th><th class="hide-sm">Special</th><th class="hide-sm">Column 2</th><th>Line</th></tr></thead>
            <tbody id="duty-rows"><tr><td colspan="6" class="empty">Results appear here.</td></tr></tbody>
          </table>
        </div>
        <div class="table-foot" id="duty-foot">Codes search by prefix: 61 loads a chapter, 6101 a heading, 6101.20.00 an exact subheading. Words search 961 headings.</div>
      </div>
      <div class="detail" id="duty-detail" hidden></div>
    </div>
  </section>

  <section class="section">
    <div class="narrow prose">
      <h2>Reading the three rate columns</h2>
      <p>Every dutiable line prints up to three rates side by side. They are not alternatives you pick from freely — which one applies is decided by the country of origin and the programme that country falls under.</p>
      <table>
        <thead><tr><th>Column</th><th>When it applies</th><th>How it is printed</th></tr></thead>
        <tbody>
          <tr><td><b>General</b></td><td>Origins with normal trade relations that are not claiming a preference</td><td><code>15.9%</code>, <code>Free</code>, <code>8.4¢/kg</code></td></tr>
          <tr><td><b>Special</b></td><td>Origins claiming a programme rate, if the rule of origin is met</td><td><code>Free (AU,BH,CL,…)</code>, <code>17.1% (AU)</code></td></tr>
          <tr><td><b>Column 2</b></td><td>Origins without normal trade relations</td><td><code>50%</code>, <code>$1.10/kg + 40%</code></td></tr>
        </tbody>
      </table>
      <p>The Special column is the one most often misread. It lists programme codes in parentheses after each rate, and a line can carry several: <code>Free (AU,BH,CL,CO,IL,JO,KR,MA,OM,P,PA,PE,S,SG) 16.6% (JP)</code> means the first group enters free while the second pays 16.6%. The code tells you which programme, not whether your goods qualify.</p>

      <h2>What the calculator will and will not do</h2>
      <ul>
        <li><b>Ad valorem rates</b> — percentages and <code>Free</code> — are multiplied by the customs value you enter. That part is pure arithmetic.</li>
        <li><b>Specific rates</b> — cents or dollars per kilogram, dozen, litre, square metre — are multiplied by the quantity you enter, in the unit the line prints. Leave the quantity blank and the calculator returns the ad valorem part only, labelled as such.</li>
        <li><b>Compound rates</b> such as <code>4.4¢/kg + 8.5%</code> need both inputs, and both parts are shown as separate steps.</li>
        <li><b>Reference rates</b> such as <code>The duty provided in the applicable subheading + 25%</code> are printed but not computed. They point at another subheading, and resolving that needs the finished classification.</li>
        <li><b>Nothing else is added.</b> Merchandise processing fee, harbour maintenance fee, Section 301 and 232 duties, AD/CVD, tariff-rate quota mechanics and PGA requirements are outside the printed rate and outside this page.</li>
      </ul>
      <div class="note"><b>Programme codes are reprinted, not interpreted.</b> The site deliberately does not map a country to a programme code. A Korean-origin sweater does not automatically take the KR rate: the product-specific rule of origin in the General Notes, the certificate of origin and the direct-shipment condition all have to hold, and that is a classification decision rather than a lookup.</div>
    </div>
  </section>

  <section class="section">
    <div class="prose">
      <h2>All 99 chapters</h2>
      <p>Chapters run from live animals to special provisions. The count beside each title is the number of code rows served from that chapter's export, so you can see where the schedule is dense before you open it. Chapters 98 and 99 exist but hold special classifications and temporary duties; a code found there usually modifies a Chapter 1–97 rate rather than replacing it.</p>
      <div class="chgrid">
        ${htsChapters.map((c) => `<button type="button" class="chbtn" data-ch="${esc(c.c)}">
          <b>${esc(c.c)}</b>
          <span>${esc(c.t || "(no title in source)")}</span>
          <i>${n(c.n)}</i>
        </button>`).join("\n        ")}
      </div>
      <p class="muted" style="font-size:.86rem">Titles are the chapter headings as USITC publishes them. A few carry typing quirks in the source itself — chapter 71 prints “stones,precious” without a space — and they are kept verbatim so that a diff against the source stays honest.</p>
    </div>
  </section>

  <section class="section">
    <div class="narrow prose">
      <h2>Limits worth knowing before you quote a number</h2>
      <ul>
        <li><b>Classification is the hard part, not the rate.</b> Finding a code here does not mean your product belongs to it. The General Rules of Interpretation and the chapter notes decide that, and a wrong code makes a correct calculation useless.</li>
        <li><b>One revision snapshot.</b> This is ${htsMeta ? esc(htsMeta.release) : "the 2026 schedule"}, retrieved ${esc(htsMeta ? htsMeta.built_at : last)}. USITC publishes revisions through the year, and each one can move rates, codes and footnotes.</li>
        <li><b>Footnotes are shown, not applied.</b> Where a line carries an endnote — “See 9903.90.08” for instance — the detail panel prints it, but the referenced provision is a separate line elsewhere in the schedule.</li>
        <li><b>No quota state.</b> The export carries a quota field that is empty for every record, so quota fill status, which changes daily, is not represented here at all.</li>
        <li><b>Four chapters do not render inline on GitHub.</b> The repository viewer stops rendering files above roughly half a megabyte, which hits chapters 29, 62, 84 and 99. Their “open at that line” link still resolves, but for those four use “download the file” and jump to the line in any editor; the SHA-256 above proves you are holding the same bytes.</li>
      </ul>
    </div>
    ${prov(manifest, "hts/chapter-*.json")}
  </section>

  ${faqBlock(htsFaq)}
</div>`,
};

export const toolPages = [home, postal, country, airport, tld, duty];
export { prov, faqBlock, crumb, faqLD, esc, n, ccTLD, gTLD, idnTLD };
