/* Dictionnaire français (unité France). Tout le texte des pages vient d'ici. */

const dict = {
  layout: {
    brand: "Générateur d'adresses FR",
    nav: {
      home: "Générateur",
      sources: "Sources des données",
      privacy: "Confidentialité",
    },
    navLabel: "Navigation du site",
    footerNote:
      "Adresses françaises synthétiques construites à partir de la Base officielle des codes postaux de La Poste. Chaque code postal affiché renvoie à une ligne physique du fichier officiel.",
    footerBottom:
      "Site indépendant, sans lien avec La Poste, l'INSEE ou l'ARCEP. Les données générées sont fictives et ne doivent servir à usurper l'identité de personne.",
  },

  home: {
    title: "Générateur d'adresses françaises — rue, code postal et ville",
    description:
      "Générez des adresses françaises aléatoires avec un vrai code postal, la ville correspondante et un numéro de rue : chaque résultat est tracé jusqu'à la ligne du fichier officiel de La Poste. Gratuit, sans inscription, tout se passe dans votre navigateur.",
    h1: "Générateur d'adresses françaises",
    lead:
      "Composez des adresses réalistes pour vos tests, formulaires et jeux de données. Le code postal et la ville proviennent de la Base officielle des codes postaux ; chaque carte indique la ligne exacte du fichier d'origine.",
    stateLabel: "Département",
    genderLabel: "Prénom",
    countLabel: "Combien",
    gender: {
      random: "Aléatoire",
      male: "Prénom masculin",
      female: "Prénom féminin",
    },
    toggleLegend: "Inclure dans chaque adresse",
    toggles: {
      name: "Nom complet",
      phone: "Téléphone",
      email: "E-mail",
      unit: "Appartement / bâtiment",
      oneline: "Format sur une ligne",
    },
    buttons: {
      generate: "Générer des adresses",
      copyAll: "Tout copier",
    },
    sampleTitle: "Exemples générés à l'avance",
    sampleNote:
      "Ces trois cartes sont produites à la construction du site à partir des vrais fichiers : vous pouvez les vérifier avant même de cliquer. Le badge indique le numéro de ligne dans ",
    sampleNoteLink: "le fichier source",
    sampleNoteTail: ".",
    format: {
      h2: "Comment se lit une adresse française",
      p:
        "L'usage postal français va du plus précis au plus général : le nom, la rue, l'éventuel complément (bâtiment, appartement), puis le code postal suivi du nom de la commune. La ligne du pays ne sert que pour un envoi depuis l'étranger.",
      example: [
        "Camille Dubois",
        "12 rue des Lilas",
        "Apt 4",
        "75011 Paris",
        "France",
      ],
      items: [
        { term: "Numéro", text: "le numéro dans la rue, de 1 à 199 ; le suffixe « bis » reste rare et volontaire." },
        { term: "Type de voie", text: "rue, avenue, boulevard, place, impasse, chemin, allée… selon la liste des types de voies." },
        { term: "Complément", text: "Apt 12 ou Bât. B, seulement si le logement est un appartement ou dans un immeuble." },
        { term: "Code postal + ville", text: "le code postal à cinq chiffres vient avant la ville : 75011 Paris, 13001 Marseille, 97400 Saint-Denis." },
      ],
      enNote:
        "Format sur une ligne, pratique pour une colonne CSV : 12 rue des Lilas, Apt 4, 75011 Paris.",
    },
    features: {
      h2: "Ce que fait ce générateur",
      items: [
        "Il tire un code postal réel dans la base officielle, en pondérant par département pour éviter que Paris écrase tout le reste.",
        "La ville affichée est celle que La Poste rattache à ce code postal : code postal et commune ne peuvent donc pas se contredire.",
        "Il génère numéro, type de voie, nom de voie, complément, nom complet, téléphone et e-mail selon vos options.",
        "Chaque carte affiche le numéro de ligne du fichier officiel : n'importe quel résultat peut être recontrôlé à la main.",
        "Export JSON ou CSV, copie du texte brut en un clic.",
        "Tout est calculé dans le navigateur : aucune adresse générée n'est envoyée ni stockée.",
      ],
    },
    source: {
      h2: "D'où viennent les données",
      p1:
        "Le référentiel est la Base officielle des codes postaux publiée par La Poste sur data.gouv.fr : 39 192 lignes décrivant les couples commune × code postal, soit 6 328 codes postaux distincts après dédoublonnage.",
      p2:
        "Quand un code postal couvre plusieurs communes, la ligne retenue est la première sans complément Ligne_5, car Ligne_5 désigne un lieu-dit et non la commune elle-même. Les noms sont remis en casse normale (Saint-Denis, Aix-en-Provence) et les suffixes d'arrondissement de Paris, Lyon et Marseille sont retirés. Tailles, empreintes SHA-256 et mode de vérification sont détaillés sur la ",
      p2Link: "page des sources",
      p2Tail: ".",
    },
    notice: {
      h2: "Ce que l'outil ne fait pas",
      p:
        "Aucune adresse produite ici n'existe réellement : seuls le code postal et la ville sont réels, le reste est inventé. Les numéros de téléphone utilisent les tranches réservées par l'ARCEP aux œuvres audiovisuelles (01 99 00, 02 61 91, 03 53 01, 04 65 71, 05 36 49, 06 39 98) : ils ne peuvent être ni attribués ni appelés. Les adresses e-mail utilisent example.com, example.net ou example.org.",
    },
    faq: {
      h2: "Questions fréquentes",
      items: [
        {
          q: "Le code postal et la ville sont-ils réels ?",
          a: "Oui. Les deux viennent de la Base officielle des codes postaux et correspondent réellement l'un à l'autre. En revanche le numéro de rue, le nom de voie, le complément et la personne sont générés : l'adresse complète ne correspond à aucun logement.",
        },
        {
          q: "Pourquoi certaines communes s'écrivent-elles sans accent ?",
          a: "Le fichier de La Poste publie les noms en majuscules et sans accent (CHATEAUBRIANT). Nous rétablissons la casse et les traits d'union des formes courantes (Saint-Denis, Neuilly-sur-Seine), mais nous ne réinventons pas les accents absents du fichier : c'est un choix de fidélité à la source, vérifiable ligne par ligne.",
        },
        {
          q: "Un code postal, plusieurs communes : laquelle est affichée ?",
          a: "La première ligne du fichier qui ne porte pas de complément Ligne_5. Ce complément désigne un lieu-dit ou une boîte postale rattachée au code, pas le chef-lieu de la commune.",
        },
        {
          q: "Puis-je utiliser ces adresses dans une base de test ?",
          a: "Oui. Elles sont synthétiques et libres d'emploi pour des jeux de test, des maquettes ou des démonstrations. Ne les présentez pas comme l'adresse d'une personne réelle et ne les utilisez pas pour ouvrir un compte ou passer une vérification d'identité.",
        },
        {
          q: "Les numéros de téléphone sont-ils appelables ?",
          a: "Non. Ils appartiennent aux tranches que l'ARCEP réserve aux fictions audiovisuelles (décision n° 2018-0881) : ces numéros ne sont attribués à personne et ne peuvent pas être joints.",
        },
        {
          q: "Quand les données ont-elles été récupérées ?",
          a: "La date de construction et l'empreinte SHA-256 du fichier figurent sur la page des sources. Les codes postaux évoluent lentement, mais une fusion de communes peut créer un décalage : recontrôlez le fichier si vous avez besoin de la valeur du jour.",
        },
      ],
    },
    jsonldName: "Générateur d'adresses françaises",
    jsonldDesc:
      "Générer des adresses françaises aléatoires avec code postal et ville réels, tracés jusqu'à la ligne du fichier officiel de La Poste.",
  },

  trust: {
    sources: {
      title: "Sources et vérification — Générateur d'adresses FR",
      description:
        "Chaque code postal de ce générateur provient de la Base officielle des codes postaux. Nom du fichier, taille, empreinte SHA-256, nombre de lignes et méthode de vérification sont publiés ici.",
      h1: "Sources des données et vérification",
      intro:
        "Rien ici n'est saisi à la main. Le code postal et la ville de chaque adresse proviennent d'un seul fichier public, et chaque carte affiche le numéro de ligne utilisé : vous pouvez ouvrir le même fichier et refaire le contrôle.",
      h2Files: "Fichier utilisé",
      th: { file: "Fichier", content: "Contenu", rows: "Lignes", sha: "SHA-256" },
      h2Url: "Où le télécharger",
      urlLabels: {
        landing: "Base officielle des codes postaux (data.gouv.fr)",
        direct: "Téléchargement direct du CSV",
      },
      h2Verify: "Vérifier un résultat vous-même",
      verifySteps: [
        "Téléchargez le CSV depuis le lien ci-dessus et gardez-le intact.",
        "Calculez son empreinte (sha256sum fichier.csv) et comparez-la à celle du tableau : elles doivent être identiques.",
        "Repérez sur une carte le numéro de ligne affiché, puis ouvrez cette ligne dans le fichier. La ligne 1 est l'en-tête : les numéros sont des lignes physiques, pas des index d'enregistrement.",
        "Vérifiez que le troisième champ (Code_postal) correspond au code postal affiché et que le deuxième (Nom_de_la_commune) correspond à la ville, aux majuscules près.",
        "Le fichier est encodé en ISO-8859-1 et séparé par des points-virgules : ouvrez-le avec cet encodage pour voir les accents.",
      ],
      h2Rules: "Comment le fichier devient une adresse",
      rules: [
        "Les lignes dont le code postal ne fait pas cinq chiffres, ou dont le code commune est vide, sont écartées.",
        "Pour un code postal présent plusieurs fois, on garde la première ligne sans complément Ligne_5 ; les suivantes décrivent des lieux-dits du même code.",
        "Le département est déduit du code INSEE : deux premiers chiffres en métropole, trois pour les DOM (971 à 976), 2A et 2B pour la Corse.",
        "Les noms sont remis en casse normale, les abréviations ST et STE développées, et les traits d'union rétablis pour les formes courantes (Saint-Denis, Neuilly-sur-Seine, Aix-en-Provence). Les accents absents du fichier ne sont pas inventés.",
        "Les suffixes d'arrondissement (PARIS 11, LYON 03, MARSEILLE 08) sont retirés : l'adresse postale s'écrit 75011 Paris.",
        "Les collectivités d'outre-mer hors départements (975, 977, 978, 984, 986, 987, 988) sont exclues : ce ne sont pas des départements et leur plan de numérotation postale diffère.",
        "Numéro, voie, complément, personne, téléphone et e-mail sont générés localement. Les téléphones appartiennent aux tranches réservées par l'ARCEP aux œuvres audiovisuelles, les e-mails aux domaines réservés example.com, example.net et example.org.",
      ],
      curatedNote: "listes courtes rédigées à la main, sans empreinte",
      fetchedNote: "Données construites le {built_at}. Le décompte de lignes inclut l'en-tête.",
      h2Missing: "Ce que ce fichier ne contient pas",
      pMissing1:
        "La Base officielle des codes postaux décrit les codes postaux et les communes, pas les rues. Elle ne contient ni voies, ni numéros, ni lieux-dits exploitables à l'échelle nationale, et pas davantage de coordonnées géographiques.",
      pMissing2:
        "Elle ne contient pas non plus les boîtes postales « Cedex », ni les codes spéciaux des entreprises et des administrations. C'est pourquoi le générateur n'invente pas de Cedex : mieux vaut une adresse sans Cedex qu'un code inventé impossible à vérifier.",
    },
    privacy: {
      title: "Confidentialité — Générateur d'adresses FR",
      description:
        "Ce que ce générateur collecte ou non, comment la génération se déroule dans votre navigateur et ce que vous pouvez faire des données produites.",
      h1: "Confidentialité",
      sections: [
        {
          h2: "La génération a lieu dans votre navigateur",
          p:
            "Les fichiers de codes postaux sont de simples fichiers JSON statiques. Au clic sur « Générer », les adresses sont construites dans votre navigateur à partir de ces fichiers. Elles ne sont jamais envoyées à un serveur, jamais enregistrées, et disparaissent dès que vous fermez la page.",
        },
        {
          h2: "Ce qui n'est pas collecté",
          p:
            "Il n'y a ni compte, ni formulaire, ni connexion. L'outil ne demande ni votre nom, ni votre adresse, ni votre téléphone, et n'écrit aucune adresse générée dans une base.",
        },
        {
          h2: "Cookies et mesure d'audience",
          p:
            "Aucun cookie n'est posé pour le générateur et aucun contenu généré n'est journalisé. Si une mesure d'audience agrégée est ajoutée plus tard, cette page sera mise à jour avant sa mise en ligne.",
        },
        {
          h2: "Vos responsabilités",
          p:
            "Les adresses produites sont fictives. Ne les utilisez pas pour usurper une identité, ouvrir un compte, passer une vérification d'adresse ou envoyer un courrier se présentant comme celui d'un foyer réel.",
        },
        {
          h2: "Données tierces",
          p:
            "Le référentiel vient de la Base officielle des codes postaux publiée par La Poste sous Licence Ouverte 2.0. Voir la page des sources pour le nom du fichier et son empreinte.",
        },
      ],
    },
  },

  card: {
    badge: "ligne {n} du fichier La Poste",
    badgeCounty: "ligne {n} du fichier La Poste",
    copy: "Copier",
    tooltip: "Ligne physique dans la Base officielle des codes postaux.",
  },

  js: {
    randomState: "Aléatoire (tous les départements)",
    stateMeta: "{n} codes postaux",
    noMatch: "Aucun département ne correspond",
    copied: "Copié",
    genFail: "Échec de la génération : ",
    initFail: "Échec de l'initialisation : ",
  },

  notfound: {
    title: "Page introuvable — Générateur d'adresses FR",
    h1: "Page introuvable",
    lead: "Cette adresse n'existe pas. ",
    backLink: "Retour au générateur",
  },
};

export default dict;
