// Taxonomie des secteurs de Libaku AI, partagee par le parcours et la vitrine.
export type Secteur = { v: string; motsCles: string[] };
export const GROUPES_SECTEURS: { titre: string; secteurs: Secteur[] }[] = [
  {
    titre: "Services & conseil",
    secteurs: [
      { v: "Conseil & études", motsCles: ["étude", "consultance", "audit", "assistance technique"] },
      { v: "Suivi-évaluation & données", motsCles: ["suivi-évaluation", "collecte de données", "enquête", "évaluation"] },
      { v: "Juridique, fiscal & comptable", motsCles: ["juridique", "comptabilité", "audit financier", "fiscalité"] },
      { v: "Ressources humaines & recrutement", motsCles: ["recrutement", "ressources humaines", "gestion du personnel"] },
      { v: "Formation & renforcement des capacités", motsCles: ["formation", "renforcement des capacités", "coaching"] },
      { v: "Communication & médias", motsCles: ["communication", "sensibilisation", "médias", "événementiel"] },
    ],
  },
  {
    titre: "Infrastructures, industrie & ressources",
    secteurs: [
      { v: "BTP & infrastructures", motsCles: ["construction", "réhabilitation", "génie civil", "contrôle des travaux"] },
      { v: "Énergie & électricité", motsCles: ["énergie", "électrification", "réseau électrique", "éclairage"] },
      { v: "Eau, hygiène & assainissement", motsCles: ["eau potable", "assainissement", "forage", "WASH"] },
      { v: "Mines & hydrocarbures", motsCles: ["mines", "géologie", "hydrocarbures", "carrières"] },
      { v: "Industrie & transformation", motsCles: ["industrie", "transformation", "usine", "manufacture"] },
      { v: "Télécommunications", motsCles: ["télécommunications", "fibre optique", "réseau mobile"] },
      { v: "Transport & logistique", motsCles: ["transport", "logistique", "véhicules", "entreposage"] },
      { v: "Immobilier & urbanisme", motsCles: ["immobilier", "urbanisme", "aménagement", "cadastre"] },
    ],
  },
  {
    titre: "Social, santé & territoires",
    secteurs: [
      { v: "Santé", motsCles: ["santé", "médicaments", "équipements médicaux", "nutrition"] },
      { v: "Éducation", motsCles: ["éducation", "école", "enseignement", "alphabétisation"] },
      { v: "Agriculture & élevage", motsCles: ["agriculture", "semences", "élevage", "agro-industrie"] },
      { v: "Pêche & sécurité alimentaire", motsCles: ["pêche", "sécurité alimentaire", "aquaculture"] },
      { v: "Environnement & biodiversité", motsCles: ["environnement", "biodiversité", "forêt", "conservation"] },
      { v: "Genre & protection", motsCles: ["genre", "VBG", "protection", "leadership féminin"] },
      { v: "Gouvernance & droits humains", motsCles: ["gouvernance", "droits humains", "justice", "décentralisation"] },
      { v: "Humanitaire & urgence", motsCles: ["humanitaire", "urgence", "abris", "distribution"] },
      { v: "Culture, sport & industries créatives", motsCles: ["culture", "sport", "industries créatives", "patrimoine"] },
      { v: "Tourisme & hôtellerie", motsCles: ["tourisme", "hôtellerie", "restauration"] },
    ],
  },
  {
    titre: "Commerce & finance",
    secteurs: [
      { v: "Commerce & distribution", motsCles: ["commerce", "distribution", "import-export", "grossiste"] },
      { v: "Fournitures & équipements", motsCles: ["fourniture", "équipements", "mobilier", "matériel"] },
      { v: "Banque, microfinance & assurance", motsCles: ["microfinance", "inclusion financière", "assurance", "crédit"] },
      { v: "Sécurité & gardiennage", motsCles: ["sécurité", "gardiennage", "vidéosurveillance"] },
    ],
  },
  {
    titre: "Numérique & métiers du futur",
    secteurs: [
      { v: "Informatique & logiciels", motsCles: ["logiciel", "informatique", "système d'information", "réseaux"] },
      { v: "Intelligence artificielle & data science", motsCles: ["intelligence artificielle", "data science", "apprentissage automatique", "analyse de données"] },
      { v: "Cybersécurité", motsCles: ["cybersécurité", "sécurité informatique", "protection des données"] },
      { v: "Cloud & infrastructures numériques", motsCles: ["cloud", "hébergement", "datacenter", "infrastructure numérique"] },
      { v: "Fintech & paiement mobile", motsCles: ["fintech", "paiement mobile", "mobile money", "transferts monétaires"] },
      { v: "E-commerce & plateformes", motsCles: ["e-commerce", "marketplace", "plateforme numérique"] },
      { v: "Agritech", motsCles: ["agritech", "agriculture intelligente", "traçabilité"] },
      { v: "Healthtech & télémédecine", motsCles: ["e-santé", "télémédecine", "dossier médical"] },
      { v: "Edtech & e-learning", motsCles: ["e-learning", "edtech", "formation en ligne"] },
      { v: "Géomatique, SIG & drones", motsCles: ["SIG", "cartographie", "télédétection", "drones"] },
      { v: "Énergies renouvelables & mobilité électrique", motsCles: ["solaire", "énergies renouvelables", "mini-réseaux", "mobilité électrique"] },
      { v: "Économie verte & crédits carbone", motsCles: ["économie verte", "crédits carbone", "économie circulaire", "recyclage"] },
      { v: "IoT, robotique & villes intelligentes", motsCles: ["IoT", "objets connectés", "robotique", "ville intelligente"] },
      { v: "Blockchain & identité numérique", motsCles: ["blockchain", "identité numérique", "registres numériques"] },
    ],
  },
];
export const SECTEURS: Secteur[] = GROUPES_SECTEURS.flatMap((g) => g.secteurs);
