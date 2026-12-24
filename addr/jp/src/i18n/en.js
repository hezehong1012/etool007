/* English reference translation. */
export default {
  layout: {
    brand: "Japanese Address Generator",
    nav: {
      home: "Address Generator",
      sources: "Data Sources",
      about: "About",
      privacy: "Privacy",
    },
    footerNote:
      "Generates disposable Japanese test addresses on the fly from public Japan Post postal-code data. Generated results do not correspond to any real person or address.",
    footerBottom: "© 2026 Japanese Address Generator · Postal-code data provided by Japan Post",
    switcherLabel: "Language",
    navLabel: "Site navigation",
  },

  home: {
    h1: "Japanese Address Generator｜Free Test Japanese Addresses",
    lead:
      "Generate internally consistent Japanese addresses — postal code, prefecture, city, and town — on the fly from Japan Post's official postal-code dataset (KEN_ALL). Optional names, phone numbers, emails and building names, romanized output, and JSON/CSV export. Everything runs in your browser; no input is sent to a server.",
    prefLabel: "Prefecture",
    genderLabel: "Gender",
    countLabel: "Quantity",
    gender: { random: "Random", male: "Male", female: "Female" },
    countUnit: "",
    toggleLegend: "Include",
    toggles: {
      name: "Name",
      phone: "Phone number",
      email: "Email",
      building: "Building & room number",
      romaji: "Romanized output",
    },
    buttons: {
      generate: "Generate addresses",
      copyAll: "Copy all",
      json: "JSON",
      csv: "CSV",
    },
    sampleTitle: "Sample results (real data, with source line numbers)",
    sampleNote:
      "These are reproducible samples built at publish time. The “KEN_ALL.CSV line N” badge on each card refers to the physical line in the official Japan Post file.",
    sampleNoteLink: "Data sources",
    sampleNoteTail: "You can download the original file from that page and match the same line.",
    format: {
      h2: "Japanese address format and writing order",
      p: "A Japanese address is written from the broadest level to the most specific: postal code first, then prefecture → city → town → chome/block/number, followed by the building name and room number, and finally the recipient's name.",
      example: ["〒100-0001", "1-2-3 Chiyoda, Chiyoda-ku, Tokyo", "Sunshine Heights Room 305", "Taro Yamada"],
      items: [
        { term: "Postal code", text: "Seven digits split by a hyphen into three and four (e.g., 100-0001)." },
        { term: "Prefecture", text: "One of 47 top-level administrative regions (Tokyo, Hokkaido, Osaka, Kyoto, and the rest are labeled “-ken”)." },
        { term: "City / ward / town", text: "Includes designated-city wards (-ku), cities (-shi), towns (-cho), and villages (-mura)." },
        { term: "Chome / block / number", text: "“1-2-3” means 1-chome, 2-ban, 3-go. If the town name already contains “chome”, only the block and number are added." },
      ],
      enNote:
        "In English order the sequence is reversed: number and street first, then city, prefecture, postal code, and country at the end. Turn on “Romanized output” to see this English-order version alongside the Japanese one.",
    },
    features: {
      h2: "What this generator can do",
      items: [
        "Pick one of 47 prefectures, or random nationwide selection weighted by town-record count",
        "Generate 1 to 20 addresses at once, with one-click copy per card",
        "Optionally attach a name, mobile number, email address, and building/room number",
        "Output both Japanese and romanized (English) forms",
        "Copy everything, or download as JSON / CSV",
      ],
    },
    source: {
      h2: "Data provenance and reliability",
      p1: "The geographic part of each address (postal code, prefecture, city, town) comes directly from Japan Post's official datasets <strong>KEN_ALL.CSV</strong> (kana version) and <strong>KEN_ALL_ROME.CSV</strong> (romanized version). Each generation picks one official data row and combines it with test-only variable parts such as block/number and name, so the postal code and town never mismatch.",
      p2: "The original file's download URL, SHA-256 hash, row counts, and the physical source line for every record are listed on the ",
      p2Link: "data sources page",
      p2Tail: "and in the site manifest, so any row can be verified by sampling.",
    },
    notice: {
      h2: "Notes on using these as test data",
      p: "The generated addresses, names, phone numbers, and emails are <strong>fictional test data</strong> for validating software, testing form inputs, or demo screens. They do not represent a real person or household and must not be used for actual mailing, phone calls, contracts, or identity verification. Even where the town is real, the block/number is randomly generated, so a real building may not exist at that number.",
    },
    faq: {
      h2: "Frequently asked questions",
      items: [
        {
          q: "Is the generated address a real one?",
          a: "The prefecture, city, town, and postal code are a real combination in Japan Post's official data, but the block/number and name are randomly generated fictional parts. We do not guarantee that a real address exists.",
        },
        {
          q: "Is it free? Do I need to sign up?",
          a: "It is free and requires no account or login. Generation runs entirely in your browser; your input is not sent to a server.",
        },
        {
          q: "Why are example.com emails used?",
          a: "example.com / example.net / example.org / test.jp are domains reserved for documents and testing. They are not used for real mail, so they form safe test data that won't inconvenience a real third party.",
        },
        {
          q: "Can I use these directly for form-input testing?",
          a: "Yes. Each postal code and field can be copied individually, and you can export JSON / CSV, so the dataset works directly as a test set during development. It is suitable as dummy data that carries no real person's information.",
        },
      ],
    },
    title: "Japanese Address Generator｜Free Test Japanese Addresses (Postal Code, Romanized)",
    description:
      "Generate internally consistent Japanese addresses from Japan Post's official postal-code data: prefecture, city, town, and postal code. Optional name, phone, email, and building, romanized output, JSON/CSV export. Verify provenance by source line number.",
    jsonldName: "Japanese Address Generator",
    jsonldDesc: "Free tool that generates test Japanese addresses from Japan Post's official postal-code data.",
  },

  trust: {
    sources: {
      title: "Data Sources and Verification｜Japanese Address Generator",
      description:
        "We publish the download URL, SHA-256 hash, and row counts for Japan Post's official KEN_ALL postal-code data, plus the step-by-step procedure to verify any record by line number.",
      h1: "Data sources and verification",
      intro:
        "Our address data is derived from postal-code data published publicly by Japan Post Co., Ltd. Every geographic part of a result maps to a row in the official files below; the “KEN_ALL.CSV line N” badge on a card is that physical row number.",
      h2Files: "Data files used",
      th: { file: "File", content: "Contents", rows: "Rows", sha: "SHA-256" },
      curatedNote: "N/A (manually curated)",
      rowUsed: "used",
      rowExcluded: "excluded",
      h2Url: "Download URLs (official)",
      urlLabels: {
        page: "Postal-code data guide page",
        directKj: "KEN_ALL (kana) direct link",
        pageRome: "Romanized data guide page",
        directRome: "KEN_ALL_ROME (romanized) direct link",
      },
      fetchedNote: "Fetched on {built_at}. Files are cp932 (Shift-JIS), headerless CSV; the first line is the first record.",
      h2Verify: "Verify by sampling a source line",
      verifySteps: [
        "Download ken_all.zip from the direct link above and unzip it to obtain KEN_ALL.CSV.",
        "Check the line number shown on the generated card (e.g., {lineNo}).",
        "Open KEN_ALL.CSV in a text editor and jump to that physical line. Mind the cp932 character encoding.",
        "Confirm that the postal code, prefecture, city, and town on that line match the card.",
      ],
      verifyTail: "If the hash matches the value above, our file and the official file hold identical content.",
      h2Rules: "Processing rules",
      rules: [
        "Rows with the placeholder town “not listed below” are excluded from generation because they do not identify a place ({excluded} rows).",
        "Parenthetical town suffixes (chome ranges, “etc.”) are removed; chome/block/number are added separately at generation time.",
        "“Ichien” (meaning the whole municipality) is removed as a non-specific notation.",
        "Kana readings are converted from half-width to full-width katakana. Romanization uses the official romanized file preferentially; the five missing rows are left blank.",
        "Names are picked at random from the curated list in data/curated. Romanized names are deterministically converted from the kana.",
      ],
    },
    about: {
      title: "About｜Japanese Address Generator",
      description: "The purpose of this generator, our approach to data, and why results are fictional test data.",
      h1: "About",
      lead: "The Japanese Address Generator is a free tool that makes it easy to create the “dummy Japanese address” needed in software development and testing, grounded in reliable official data.",
      h2Why: "Why we built it",
      pWhy: "Form-input tests, demo screens, and sample reports often need fictional addresses that do not identify a real person. Yet randomly concatenated addresses frequently have postal codes that don't match the town, so they are useless for validation tests. This site picks one row from Japan Post's official postal-code data and reuses that row's postal code, prefecture, city, and town as-is, giving test data whose geographic parts are always consistent.",
      h2Data: "Our approach to data",
      pData: "We treat the data itself as the core value and bind every address to a line number in the official file. The original file's URL, hash, row counts, and processing rules are published on the ",
      pDataLink: "data sources page",
      pDataTail: " so any row can be verified by sampling.",
      h2Position: "Status of generated results",
      pPosition: "The town and postal code are a real combination, but the block/number, name, phone number, and email are fictional parts generated for testing. They do not represent a real person or household and are not intended for actual mailing, solicitation, contracts, or identity verification.",
      h2Contact: "Contact",
      pContact: "If you notice a data defect or a functional problem, please contact the site operator in line with the policy on the privacy page. We will address what can be fixed promptly.",
    },
    privacy: {
      title: "Privacy Policy｜Japanese Address Generator",
      description: "Privacy policy for the Japanese Address Generator. Address generation completes in the browser; your input is not saved on a server.",
      h1: "Privacy Policy",
      sections: [
        {
          h2: "Handling of personal information",
          p: "Address generation on this site runs entirely in the visitor's browser. The server does not receive or store anything you enter or select to generate an address, and the site does not collect the generated fictional data.",
        },
        {
          h2: "Analytics",
          p: "To deliver pages and improve quality, the site may use traffic and delivery statistics provided by the hosting provider (Cloudflare), such as IP address, browser type, access time, and referrer. These are not used to identify individuals.",
        },
        {
          h2: "Cookies",
          p: "We do not use login or personal-identification cookies for the address generator. Any settings kept in your browser remain within your own device.",
        },
        {
          h2: "Third-party links",
          p: "The data sources page links to third-party websites, including Japan Post. The content and privacy policies of those destinations are governed by each site's own terms.",
        },
        {
          h2: "Nature of the data",
          p: "Generated names, addresses, phone numbers, and emails are fictional test data; we do not collect or publish information about real individuals. Even if something accidentally matches real information, we are not identifying or displaying that person.",
        },
        {
          h2: "Policy changes",
          p: "This policy may be updated as needed. Updates will be posted on this page.",
        },
      ],
    },
  },

  card: {
    badge: "KEN_ALL.CSV line {n}",
    copy: "Copy",
    tooltip: "Physical line in the official CSV. Download the original file from the sources page to verify.",
  },

  js: {
    randomPref: "Random (nationwide)",
    prefCount: "{name} ({n})",
    copied: "Copied",
    genFail: "Generation failed: ",
    initFail: "Initialization failed: ",
  },

  notfound: {
    title: "Page not found｜Japanese Address Generator",
    h1: "Page not found",
    lead: "The page you are looking for has moved, been removed, or the URL is incorrect.",
    backLink: "Back to the address generator",
  },
};
