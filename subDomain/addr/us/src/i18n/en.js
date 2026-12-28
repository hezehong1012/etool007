/* 英语字典（美国单元）。所有页面文案都从这里取，不在模板里硬编码。 */

const dict = {
  layout: {
    brand: "US Address Generator",
    nav: {
      home: "Generator",
      sources: "Data sources",
      privacy: "Privacy",
    },
    navLabel: "Site navigation",
    switcherLabel: "Language",
    footerNote:
      "Synthetic US addresses built from U.S. Census Bureau ZCTA files. Every ZIP in a generated address can be traced back to a physical line in the official file.",
    footerBottom:
      "Not affiliated with the United States Postal Service or the U.S. Census Bureau. Generated data is fictional and must not be used to impersonate anyone.",
  },

  home: {
    title: "US Address Generator — Random Street, City, State and ZIP",
    description:
      "Generate random US addresses with a real city, state and ZIP Code Tabulation Area, traced to U.S. Census Bureau files line by line. Free, no signup, works offline in your browser.",
    h1: "US address generator",
    lead:
      "Build realistic US addresses for testing, form filling and mock datasets. The city, state and ZIP in every result come from an official Census file, and each card shows the exact line it was taken from.",
    stateLabel: "State",
    genderLabel: "Name",
    countLabel: "How many",
    countUnit: "",
    gender: {
      random: "Random",
      male: "Male name",
      female: "Female name",
    },
    toggleLegend: "Include in each address",
    toggles: {
      name: "Full name",
      phone: "Phone number",
      email: "Email",
      unit: "Apartment / suite",
      oneline: "One-line form",
    },
    buttons: {
      generate: "Generate addresses",
      copyAll: "Copy all",
    },
    sampleTitle: "Sample output",
    sampleNote:
      "These three cards are generated at build time from the real data files, so you can check them before clicking anything. The badge shows the line number in ",
    sampleNoteLink: "the source file",
    sampleNoteTail: ".",
    format: {
      h2: "How a US address is laid out",
      p:
        "US mail is written smallest unit first, ending with the city, the two-letter state abbreviation and the ZIP code. The country line is only needed when mailing from outside the United States.",
      example: [
        "Jordan Ellis",
        "1428 W Maple Ave Apt 5B",
        "Springfield, IL 62701",
        "United States",
      ],
      items: [
        { term: "Street number", text: "the building number on the block, 1 to 5 digits." },
        { term: "Street name", text: "an optional direction (N, S, E, W), a name, and a type such as St, Ave, Blvd, Ln or Rd." },
        { term: "Unit line", text: "Apt, Unit or Ste plus a short number, only when the building has multiple units." },
        { term: "City, state, ZIP", text: "for example Springfield, IL 62701 — the comma sits between city and state." },
      ],
      enNote:
        "One-line form, useful for CSV columns and API payloads: 1428 W Maple Ave Apt 5B, Springfield, IL 62701.",
    },
    features: {
      h2: "What this generator does",
      items: [
        "Picks a ZIP Code Tabulation Area at random, weighted by how many ZCTAs each state has, so you get a realistic mix of states.",
        "Resolves the city and state from the Census relationship files instead of guessing, so state and ZIP never contradict each other.",
        "Generates a street number, direction, street name and type, an optional apartment, an optional full name, phone and email.",
        "Shows the source file line on every card, so any result can be verified against the public download.",
        "Exports JSON or CSV, and copies the plain-text addresses to the clipboard in one click.",
        "Runs entirely in your browser — no request leaves the page, and nothing is stored about what you generated.",
      ],
    },
    source: {
      h2: "Where the data comes from",
      p1:
        "The geography comes from two public U.S. Census Bureau files: the 2020 ZCTA5 to Place relationship file and the 2020 ZCTA5 to County relationship file. Together they hold 33,774 ZIP Code Tabulation Areas across the 50 states, DC and Puerto Rico.",
      p2:
        "The state is taken from the county that covers most of the ZCTA's land area; the city is the place that covers most of its land area within that state, with legal suffixes such as city, town or CDP removed. Every address card prints the physical line numbers it used. Full details, file sizes and SHA-256 hashes are on the ",
      p2Link: "data sources page",
      p2Tail: ".",
    },
    notice: {
      h2: "What this tool deliberately does not do",
      p:
        "ZIP Code Tabulation Areas are the Census Bureau's areal approximation of ZIP Codes, not the postal routing list itself. PO-box-only, unique and military ZIPs have no ZCTA, so codes such as 73301 or 85001 will not appear here. Phone numbers always use the 555-0100 to 555-0199 range reserved for fiction, and email addresses always use example.com, example.net or example.org.",
    },
    faq: {
      h2: "Questions",
      items: [
        {
          q: "Is a ZIP Code Tabulation Area the same as a ZIP Code?",
          a: "No. A ZCTA is built by the Census Bureau to approximate the area served by a ZIP Code so that census data can be mapped. Most 5-digit ZCTAs match a ZIP Code exactly, but ZCTAs only cover areas with residential delivery, so PO-box-only, unique and military ZIPs are missing.",
        },
        {
          q: "Are these real addresses?",
          a: "No. The city, state and ZIP combination is real geography, but the street number, street name, apartment and person are generated. An address produced here does not identify a real household and should not be used to contact anyone.",
        },
        {
          q: "Why is the city sometimes a county name?",
          a: "About 15 percent of ZCTAs cover rural land that does not fall inside any Census place, so there is no city name to report. For those ZIPs the tool falls back to the county name, and the source page documents this rule.",
        },
        {
          q: "Can I use the output in a database or a demo?",
          a: "Yes. The output is synthetic and free to use in test fixtures, seed data, screenshots and mock datasets. Do not present it as a real person's address, and do not use it to open accounts or verify identity anywhere.",
        },
        {
          q: "How current is the data?",
          a: "The files come from the 2020 Census geography releases, which is the latest ZCTA vintage the Census Bureau publishes. ZIP assignments change over time, so a small number of recent ZIPs may be missing.",
        },
        {
          q: "Do you store what I generate?",
          a: "No. Generation happens in your browser with data files served as static assets. There is no account, no server-side logging of results and no cookie for generated addresses.",
        },
      ],
    },
    jsonldName: "US Address Generator",
    jsonldDesc:
      "Generate random US addresses with real city, state and ZIP Code Tabulation Area data traced to U.S. Census Bureau files.",
  },

  trust: {
    sources: {
      title: "Data sources and verification — US Address Generator",
      description:
        "Every US ZIP in this generator comes from a public U.S. Census Bureau relationship file. File names, sizes, SHA-256 hashes, row counts and line-level verification steps are listed here.",
      h1: "Data sources and how to verify them",
      intro:
        "Nothing on this site is typed in by hand. The ZIP, city, state and county in every generated address come from two public Census Bureau files, and each address card shows the physical line numbers it used so you can open the same file and check.",
      h2Files: "Files used",
      th: {
        file: "File",
        content: "Contents",
        rows: "Data rows",
        sha: "SHA-256",
      },
      h2Url: "Where to download them",
      urlLabels: {
        landing: "Census relationship files index",
        directPlace: "ZCTA5 to Place (direct link)",
        directCounty: "ZCTA5 to County (direct link)",
      },
      h2Verify: "Verify a result yourself",
      verifySteps: [
        "Download both files from the links above and keep them unmodified.",
        "Run sha256sum on each file and compare with the hash in the table — they must match exactly.",
        "Take the line number printed on an address card and open that line in the file. Note that line 1 is the header, so line numbers are physical line numbers, not row offsets.",
        "On the ZCTA5 to County line, confirm the fifth field is the ZCTA you got and that the first two digits of GEOID_COUNTY_20 match the state you were shown.",
        "On the ZCTA5 to Place line, confirm NAMELSAD_PLACE_20 is the city shown, before the legal suffix was removed.",
      ],
      h2Rules: "How the raw files are turned into an address",      rules: [
        "Rows where GEOID_ZCTA5_20 is empty are skipped: they describe place area that does not fall inside any ZCTA.",
        "The state comes from the county with the largest AREALAND_PART for that ZCTA. The first two digits of GEOID_COUNTY_20 are the state FIPS code.",
        "The city comes from the place with the largest AREALAND_PART inside that same state. If the ZCTA has no place at all, the county name is used and the place line number is recorded as 0.",
        "Legal suffixes such as city, town, village, borough, CDP, municipality, zona urbana and county are stripped from names.",
        "The territories of American Samoa, Guam, the Northern Mariana Islands and the U.S. Virgin Islands are excluded; Puerto Rico is included.",
        "The street number, street name, apartment, person, phone and email are generated locally. Phone numbers always fall in the 555-0100 to 555-0199 range reserved for fictional use, and the area code is a representative one for the state rather than a match for the exact ZIP. Emails use the reserved example domains.",
      ],
      curatedNote: "curated, no hash (small hand-written lists)",
      fetchedNote: "Data built at {built_at}. Row counts are physical lines including the header.",
      h2Missing: "What this data set does not contain",
      pMissing1:
        "ZIP Code Tabulation Areas exist so that census statistics can be published for ZIP-like areas. The Census Bureau builds them from mail delivery routes, so they only cover land where mail is delivered to a street address. ZIPs used only for PO boxes, single large organisations, or military mail have no ZCTA and are therefore not in this generator either.",
      pMissing2:
        "That is why a handful of well-known codes, such as 73301 in Austin or 85001 in Phoenix, return nothing here. Treat this tool as coverage of street-delivery areas, not as a complete USPS ZIP list. A USPS-licensed product such as the City State file or ZIP+4 is what you would need for the full list, and those are paid products, not public data.",
    },
    privacy: {
      title: "Privacy — US Address Generator",
      description:
        "This page explains what the US Address Generator does and does not collect, how generation works in your browser, and what the generated data may be used for.",
      h1: "Privacy",
      sections: [
        {
          h2: "Generation happens in your browser",
          p:
            "The ZIP data files are plain static JSON downloads. When you press Generate, the random addresses are built inside your browser from those files. The addresses you produce are never sent to a server, never stored, and are gone as soon as you close the page.",
        },
        {
          h2: "What is not collected",
          p:
            "There is no account, no login and no form. The tool does not ask for your name, address, phone number or email, and it does not write generated addresses to any database.",
        },
        {
          h2: "Cookies and analytics",
          p:
            "No cookie is set for the generator itself, and no generated content is logged. If the site operator adds aggregate analytics later, this page will be updated before it goes live.",
        },
        {
          h2: "Your responsibilities",
          p:
            "The output is fictional. Do not use it to impersonate a person, to open accounts, to pass identity or address verification, or to send mail that pretends to come from a real household.",
        },
        {
          h2: "Third-party data",
          p:
            "Geography comes from public U.S. Census Bureau files, which are in the public domain. See the data sources page for file names and hashes.",
        },
      ],
    },
  },

  card: {
    badge: "ZCTA file line {n}",
    badgeCounty: "County file line {n}",
    copy: "Copy",
    tooltip: "Physical line in the official Census relationship file.",
  },

  js: {
    randomState: "Random (all states)",
    stateMeta: "{n} ZCTAs",
    noMatch: "No matching state",
    copied: "Copied",
    genFail: "Generation failed: ",
    initFail: "Initialization failed: ",
  },

  notfound: {
    title: "Page not found — US Address Generator",
    h1: "Page not found",
    lead: "That URL does not exist. ",
    backLink: "Go to the generator",
  },
};

export default dict;
