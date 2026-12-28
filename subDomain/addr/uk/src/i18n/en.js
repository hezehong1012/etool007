/* English dictionary (UK unit). Every page string comes from here. */

const dict = {
  layout: {
    brand: "UK Address Generator",
    nav: { home: "Generator", sources: "Data sources", privacy: "Privacy" },
    navLabel: "Site navigation",
    footerNote:
      "Synthetic UK addresses built from the ONS Postcode Directory (August 2026). Every postcode shown can be traced back to a physical line in the official ONS file.",
    footerBottom:
      "Independent site, not affiliated with the Office for National Statistics, Royal Mail or Ofcom. Generated data is fictional and must not be used to impersonate anyone.",
  },

  home: {
    title: "UK Address Generator — Random Street, Town and Postcode",
    description:
      "Generate random UK addresses with a real, live postcode and its local authority or built-up area, traced line by line to the ONS Postcode Directory. Free, no signup, runs in your browser.",
    h1: "UK address generator",
    lead:
      "Build realistic addresses for test data, form filling and mock datasets. The postcode is a real live ONS postcode and the town comes from the same file; every card prints the exact line it was taken from.",
    stateLabel: "Postcode area",
    genderLabel: "Name",
    countLabel: "How many",
    gender: { random: "Random", male: "Male name", female: "Female name" },
    toggleLegend: "Include in each address",
    toggles: {
      name: "Full name",
      phone: "Phone number",
      email: "Email",
      unit: "Flat / unit",
      oneline: "One-line form",
    },
    buttons: { generate: "Generate addresses", copyAll: "Copy all" },
    sampleTitle: "Sample output",
    sampleNote:
      "These three cards are generated at build time from the real data files, so you can check them before clicking anything. The badge shows the physical line number in ",
    sampleNoteLink: "the source file",
    sampleNoteTail: ".",
    format: {
      h2: "How a UK address is laid out",
      p:
        "Royal Mail writes UK addresses from the smallest unit upwards: name, house number and street, flat, then the post town, then the postcode on its own line. The country line is only used for mail coming from abroad.",
      example: ["Harriet Clarke", "12 High Street", "Flat 3", "Leeds", "LS1 4BS", "United Kingdom"],
      items: [
        { term: "House number", text: "1 to 249, with an occasional letter suffix such as 12A." },
        { term: "Street", text: "a name plus a type: Street, Road, Lane, Avenue, Close, Drive, Way and so on." },
        { term: "Flat or unit", text: "Flat 3 or Unit 12, only where the building is split into sub-addresses." },
        { term: "Town and postcode", text: "the town on one line, the postcode alone on the next: Leeds, then LS1 4BS. The outward code (LS1) and inward code (4BS) are never split across lines." },
      ],
      enNote:
        "One-line form, handy for CSV columns: 12 High Street, Flat 3, Leeds, LS1 4BS.",
    },
    features: {
      h2: "What this generator does",
      items: [
        "Picks a live postcode from the ONS Postcode Directory, weighted by postcode area so London does not dominate every result.",
        "Takes the town from the same record: the built-up area name where ONS publishes one, otherwise the local authority district, cleaned of 'City of' and similar prefixes.",
        "Generates house number, street, flat, full name, phone and email according to your options.",
        "Prints the physical line number of the ONS file on every card, so any result can be checked against the public download.",
        "Exports JSON or CSV and copies plain text in one click.",
        "Runs entirely in your browser: no generated address is sent anywhere or stored.",
      ],
    },
    source: {
      h2: "Where the data comes from",
      p1:
        "The reference is the ONS Postcode Directory (August 2026). It lists 2,729,090 postcode records, of which 1,797,567 are in service across England, Wales, Scotland and Northern Ireland. This generator keeps 17,462 of those live postcodes, spread over all 2,943 postcode districts.",
      p2:
        "Within each postcode district up to six real postcodes are kept, chosen with a fixed seed so the build is reproducible. The town is the built-up area name from the same release, falling back to the local authority district name. Sizes, hashes and the sampling rule are on the ",
      p2Link: "data sources page",
      p2Tail: ".",
    },
    notice: {
      h2: "What this tool deliberately does not do",
      p:
        "The postcode is real, but the house number, street, flat and person are generated, so the full address does not exist. The post town that Royal Mail prints (the 'Leeds' in LS1) comes from the paid Postcode Address File and is not public data: here the town is the ONS built-up area or local authority name instead, which can differ from the post town for the same postcode. Phone numbers always fall in the Ofcom range 07700 900000 to 900999 reserved for drama, and emails use example.com, example.net or example.org.",
    },
    faq: {
      h2: "Questions",
      items: [
        {
          q: "Is the postcode real?",
          a: "Yes, every postcode comes from the live records of the ONS Postcode Directory and is formatted the way Royal Mail writes it. The street, house number and person are not.",
        },
        {
          q: "Why is the town sometimes a council name such as 'Kensington and Chelsea'?",
          a: "Royal Mail's post town is licensed data, so it is not in the ONS file. Instead we use the built-up area name from the same release, which for London is the borough-level built-up area, and fall back to the local authority district name in rural areas. Both come from the file, so you can verify them line by line.",
        },
        {
          q: "Which postcodes are missing?",
          a: "Terminated postcodes are excluded, as are non-geographic records with no local authority, such as some large-user allocations. A postcode that was retired before August 2026 will not appear.",
        },
        {
          q: "Can I use the output in test fixtures?",
          a: "Yes. The data is synthetic and free to use in tests, seeds, screenshots and demos. Do not present it as a real person's address and do not use it to pass identity or address verification.",
        },
        {
          q: "Are the phone numbers callable?",
          a: "No. They sit in the 07700 900000 to 900999 block that Ofcom sets aside for television and radio drama, so no real subscriber holds them.",
        },
        {
          q: "How current is the data?",
          a: "The August 2026 release of the ONS Postcode Directory. The build date and the SHA-256 of the downloaded archive are published on the data sources page.",
        },
      ],
    },
    jsonldName: "UK Address Generator",
    jsonldDesc:
      "Generate random UK addresses with real live postcodes from the ONS Postcode Directory, traced to the physical source line.",
  },

  trust: {
    sources: {
      title: "Data sources and verification — UK Address Generator",
      description:
        "Every postcode here comes from the ONS Postcode Directory (August 2026). Archive size, SHA-256, row counts, the sampling rule and line-level verification steps are listed on this page.",
      h1: "Data sources and how to verify them",
      intro:
        "Nothing on this site is typed in by hand. The postcode and town in every address come from one public ONS release, and each card prints the line number it used, so you can open the same file and check.",
      h2Files: "File used",
      th: { file: "File", content: "Contents", rows: "Rows", sha: "SHA-256" },
      h2Url: "Where to download it",
      urlLabels: {
        landing: "ONS Postcode Directory dataset page",
        direct: "Direct download of the archive",
      },
      h2Verify: "Verify a result yourself",
      verifySteps: [
        "Download the archive from the link above and unpack Data/ONSPD_AUG_2026_UK.csv without editing it.",
        "Check the archive hash with sha256sum on the downloaded file and compare it with the value below.",
        "Take the line number printed on an address card and open that line in the CSV. Line 1 is the header, so these are physical line numbers.",
        "Confirm that the pcds column holds the postcode shown, and that lad26cd matches the local authority code in the table.",
        "Look up lad26cd or bua24cd in the Documents/ name files inside the archive to confirm the town name.",
      ],
      h2Rules: "How the raw file becomes an address",
      rules: [
        "Records with a termination month (doterm) are dropped: only live postcodes are used.",
        "Only the four UK country codes are kept: England, Wales, Scotland and Northern Ireland. Records without a local authority district are dropped as non-geographic.",
        "Within each postcode district (the outward code, for example SW1A) up to six postcodes are kept by reservoir sampling with a fixed seed, so the same archive always produces the same output.",
        "The town is the built-up area name from BUA 2024 where one exists, with the ONS disambiguation suffix removed ('Leeds (Leeds)' becomes 'Leeds'); otherwise it is the local authority district name with prefixes such as 'City of' removed.",
        "House number, street, flat, person, phone and email are generated locally. Phone numbers come from the Ofcom drama range 07700 900000 to 900999; emails use the reserved example domains.",
      ],
      curatedNote: "short hand-written lists, no hash",
      fetchedNote: "Data built at {built_at}. Row counts are physical lines including the header.",
      h2Missing: "What this data set does not contain",
      pMissing1:
        "The ONS Postcode Directory is a geography file, not a postal address file. It carries no street names, no house numbers and no Royal Mail post town; that detail lives in the Postcode Address File, which is licensed and paid.",
      pMissing2:
        "That is why the town on a card here can differ from the post town Royal Mail would print for the same postcode. It is also why there is no street-level suggestion: inventing streets that look real would be worse than clearly generating them.",
    },
    privacy: {
      title: "Privacy — UK Address Generator",
      description:
        "What this UK address generator collects and does not collect, how generation works in your browser, and what the generated data may be used for.",
      h1: "Privacy",
      sections: [
        {
          h2: "Generation happens in your browser",
          p:
            "The postcode files are plain static JSON. When you press Generate, the addresses are assembled inside your browser from those files. They are never sent to a server, never stored, and disappear when you close the page.",
        },
        {
          h2: "What is not collected",
          p:
            "There is no account, no form and no login. The tool does not ask for your name, address, phone or email, and it does not write generated addresses to any database.",
        },
        {
          h2: "Cookies and analytics",
          p:
            "No cookie is set for the generator and no generated content is logged. If aggregate analytics are added later, this page will be updated before they go live.",
        },
        {
          h2: "Your responsibilities",
          p:
            "The output is fictional. Do not use it to impersonate a person, to open accounts, to pass identity or address verification, or to send mail that pretends to come from a real household.",
        },
        {
          h2: "Third-party data",
          p:
            "Geography comes from the ONS Postcode Directory, published under the Open Government Licence. See the data sources page for the archive hash and row counts.",
        },
      ],
    },
  },

  card: {
    badge: "ONSPD line {n}",
    badgeCounty: "ONSPD line {n}",
    copy: "Copy",
    tooltip: "Physical line in the ONS Postcode Directory CSV.",
  },

  js: {
    randomState: "Random (all postcode areas)",
    stateMeta: "{n} postcodes",
    noMatch: "No matching postcode area",
    copied: "Copied",
    genFail: "Generation failed: ",
    initFail: "Initialization failed: ",
  },

  notfound: {
    title: "Page not found — UK Address Generator",
    h1: "Page not found",
    lead: "That URL does not exist. ",
    backLink: "Go to the generator",
  },
};

export default dict;
