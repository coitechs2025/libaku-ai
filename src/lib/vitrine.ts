// Contenus de la page d'accueil. Ajouter un secteur, une source ou une famille
// d'opportunites se fait ici, sans toucher a la mise en page.

export const FAMILLES_OPPORTUNITES = [
  { titre: "Appels d'offres", codes: ["Tenders", "RFP", "RFQ", "EOI"], texte: "Marchés publics et privés, demandes de propositions, de cotations et manifestations d'intérêt." },
  { titre: "Appels à projets", codes: ["Call for proposals"], texte: "Appels à projets et à propositions des bailleurs, fondations et agences de coopération." },
  { titre: "Subventions & financements", codes: ["Grants", "Funding"], texte: "Subventions, fonds de développement et financements internationaux." },
  { titre: "Bourses d'études", codes: ["Scholarship", "Master", "PhD"], texte: "Bourses de licence, master, doctorat et postdoc, et programmes de mobilité pour étudiants et jeunes diplômés." },
  { titre: "Recherche & fellowships", codes: ["Research grant", "Fellowship"], texte: "Appels à projets de recherche, subventions et résidences pour enseignants et chercheurs." },
  { titre: "Missions de consultance", codes: ["ToR", "Individual consultant"], texte: "Termes de référence et avis aux consultants individuels, nationaux et internationaux." },
  { titre: "Innovation challenges", codes: ["Challenge", "Prize"], texte: "Concours d'innovation, prix et défis technologiques." },
  { titre: "Accélérateurs", codes: ["Accelerator"], texte: "Programmes d'accélération et d'incubation pour startups et PME." },
  { titre: "Partenariats stratégiques", codes: ["Partnership", "Consortium"], texte: "Recherche de partenaires, consortiums et sous-traitance." },
];

export const FONCTIONNALITES = [
  { titre: "Veille intelligente", texte: "Détection automatique des nouvelles opportunités sur différentes sources internationales.", icone: "M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0m9-5v5l3 2" },
  { titre: "Analyse par intelligence artificielle", texte: "Extraction et interprétation des informations essentielles de chaque opportunité.", icone: "M9 3v2m6-2v2M9 19v2m6-2v2M3 9h2m-2 6h2m14-6h2m-2 6h2M7 7h10v10H7zM10 10h4v4h-4z" },
  { titre: "Filtrage avancé", texte: "Recherche par secteur, pays, organisation, type d'opportunité et date limite.", icone: "M4 5h16l-6 7.5V19l-4-2v-4.5z" },
  { titre: "Alertes personnalisées", texte: "Notification des nouvelles opportunités correspondant aux critères de l'utilisateur.", icone: "M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 20a2 2 0 0 0 4 0" },
  { titre: "Centralisation des opportunités", texte: "Une interface unique pour consulter et suivre les opportunités détectées.", icone: "M4 5h7v7H4zM13 5h7v4h-7zM13 11h7v8h-7zM4 14h7v5H4z" },
  { titre: "Veille internationale", texte: "Surveillance de sources institutionnelles, humanitaires, financières et privées.", icone: "M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3zM3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0" },
];

export const ETAPES_PLATEFORME = [
  { titre: "Collecte", texte: "Les sources sont relevées automatiquement plusieurs fois par jour." },
  { titre: "Lecture par l'IA", texte: "Chaque annonce est lue : émetteur, montant, pays, échéance, pièces demandées." },
  { titre: "Score et éligibilité", texte: "Chaque opportunité est comparée à votre profil et à vos références." },
  { titre: "Rapport de décision", texte: "Un rapport par offre, téléchargeable en PDF, pour décider vite : go ou no go." },
];

// `cle` = nom de la source dans la base ; null si la source n'est pas encore configuree.
export const SOURCES_VITRINE: { nom: string; cle: string | null; note?: string }[] = [
  { nom: "UNGM", cle: "UNGM" },
  { nom: "ReliefWeb", cle: "ReliefWeb" },
  { nom: "Devex", cle: null },
  { nom: "UNDP / PNUD", cle: "PNUD" },
  { nom: "UNICEF", cle: "UNICEF" },
  { nom: "UNOPS", cle: "UNOPS" },
  { nom: "Banque mondiale", cle: "Banque mondiale" },
  { nom: "Banque africaine de développement", cle: "Banque africaine de developpement" },
  { nom: "Union européenne", cle: "UE Funding & Tenders" },
  { nom: "GIZ", cle: "GIZ" },
  { nom: "Enabel", cle: "Enabel" },
  { nom: "Mediacongo", cle: "Mediacongo" },
  { nom: "LinkedIn", cle: "Alertes LinkedIn (transfert email)", note: "Alertes e-mail · branchement en cours" },
];

export const SECTEURS_VITRINE = [
  { nom: "Santé", icone: "M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" },
  { nom: "Agriculture", icone: "M12 21V9m0 0C12 5 9 3 5 3c0 4 3 6 7 6zm0 3c0-4 3-6 7-6 0 4-3 6-7 6z" },
  { nom: "Environnement", icone: "M5 19c0-8 6-14 15-14 0 9-6 15-14 15zm0 0 7-7" },
  { nom: "Éducation", icone: "M2 9l10-5 10 5-10 5zm4 2v5c3 2 9 2 12 0v-5" },
  { nom: "Infrastructures", icone: "M3 21h18M5 21V10l7-5 7 5v11M9 21v-6h6v6" },
  { nom: "Énergie", icone: "M13 2 4 14h7l-1 8 9-12h-7z" },
  { nom: "Technologies & TIC", icone: "M4 5h16v11H4zM2 20h20M9 16v4m6-4v4" },
  { nom: "SIG & Géomatique", icone: "M12 21s-6-5.4-6-11a6 6 0 1 1 12 0c0 5.6-6 11-6 11zm0-9a2 2 0 1 0 0-4 2 2 0 0 0 0 4z" },
  { nom: "Gouvernance", icone: "M3 21h18M4 10h16M12 3l9 5H3zM6 10v8m4-8v8m4-8v8m4-8v8" },
  { nom: "Développement économique", icone: "M3 17l6-6 4 4 8-8m0 0h-5m5 0v5" },
  { nom: "Humanitaire", icone: "M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10zM9 11h6m-3-3v6" },
  { nom: "Recherche & Innovation", icone: "M9 3h6M10 3v6L5 19a1.5 1.5 0 0 0 1.3 2h11.4A1.5 1.5 0 0 0 19 19l-5-10V3" },
  { nom: "Finance", icone: "M3 10h18M5 10v8m4.5-8v8m5-8v8M19 10v8M3 21h18M12 3l9 5H3z" },
  { nom: "Logistique", icone: "M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-.01M17 19a2 2 0 1 0 0-.01" },
];
