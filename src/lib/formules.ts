// Formules d'abonnement de Libaku AI. Modifier un prix ou un quota se fait ici.
// Trois niveaux pour les consultants independants, trois pour les organisations.
// Quotas mensuels : null = illimite ; 0 = non inclus.

export type CodeFormule =
  | "decouverte" | "consultant_veille" | "consultant_cv" | "consultant_offre"
  | "essentiel" | "pro" | "expert" | "pilote" | "cabinet" | "consultant";
export type Usage = "analyse" | "redaction" | "cv" | "offre";
export type Public = "organisation" | "consultant";

export type Formule = {
  code: CodeFormule;
  nom: string;
  public: Public | null;
  niveau: number;
  prixMensuelUsd: number | null;
  accroche: string;
  quotas: Record<Usage, number | null>;
  inclus: { texte: string; bientot?: boolean }[];
};

const Q = (analyse: number | null, redaction: number | null, cv: number | null, offre: number | null) => ({ analyse, redaction, cv, offre });

export const FORMULES: Formule[] = [
  // ---- Consultants independants ----
  {
    code: "consultant_veille", nom: "Veille", public: "consultant", niveau: 1, prixMensuelUsd: 3,
    accroche: "Les opportunités qui vous correspondent, et votre éligibilité.",
    quotas: Q(10, 0, 0, 0),
    inclus: [{ texte: "Missions, bourses et appels de recherche choisis d'après votre CV" }, { texte: "10 analyses d'éligibilité par mois" }, { texte: "Suivi des candidatures et rappels d'échéance" }],
  },
  {
    code: "consultant_cv", nom: "CV adapté", public: "consultant", niveau: 2, prixMensuelUsd: 5,
    accroche: "Un CV réécrit et une lettre de motivation pour chaque offre.",
    quotas: Q(15, 0, 5, 0),
    inclus: [{ texte: "Tout le niveau Veille" }, { texte: "5 dossiers par mois : CV adapté à l'offre et lettre de motivation (Word ou PDF)" }, { texte: "15 analyses d'éligibilité par mois" }],
  },
  {
    code: "consultant_offre", nom: "Offre complète", public: "consultant", niveau: 3, prixMensuelUsd: 7,
    accroche: "CV adapté, offre technique et offre financière.",
    quotas: Q(20, 0, 10, 5),
    inclus: [{ texte: "Tout le niveau CV adapté" }, { texte: "5 offres techniques et financières rédigées par mois", bientot: true }, { texte: "10 CV adaptés et 20 analyses par mois" }],
  },
  // ---- Organisations ----
  {
    code: "essentiel", nom: "Essentiel", public: "organisation", niveau: 1, prixMensuelUsd: 10,
    accroche: "La veille complète et la décision éclairée.",
    quotas: Q(15, 0, 0, 0),
    inclus: [{ texte: "Appels d'offres, subventions et programmes notés pour vous" }, { texte: "15 analyses d'éligibilité et rapports PDF par mois" }, { texte: "Candidatures, calendrier, fiche de références" }],
  },
  {
    code: "pro", nom: "Pro", public: "organisation", niveau: 2, prixMensuelUsd: 13,
    accroche: "Un premier jet de réponse pour chaque dossier.",
    quotas: Q(30, 5, 0, 0),
    inclus: [{ texte: "Tout Essentiel" }, { texte: "5 premiers jets par mois : lettre et note méthodologique" }, { texte: "30 analyses d'éligibilité par mois" }],
  },
  {
    code: "expert", nom: "Expert", public: "organisation", niveau: 3, prixMensuelUsd: 17,
    accroche: "Les offres technique et financière rédigées pour vous.",
    quotas: Q(null, 10, 0, 5),
    inclus: [{ texte: "Tout Pro" }, { texte: "5 offres techniques et financières complètes par mois", bientot: true }, { texte: "Analyses illimitées, 10 premiers jets par mois" }],
  },
  // ---- Formules internes ----
  { code: "decouverte", nom: "Essai gratuit", public: null, niveau: 0, prixMensuelUsd: 0, accroche: "Première collecte offerte.", quotas: Q(0, 0, 0, 0), inclus: [] },
  { code: "pilote", nom: "Pilote", public: null, niveau: 9, prixMensuelUsd: 0, accroche: "Accès complet (CO ITECH SOLUTIONS).", quotas: Q(null, 20, 20, 10), inclus: [] },
  { code: "cabinet", nom: "Cabinet", public: null, niveau: 4, prixMensuelUsd: null, accroche: "Sur mesure.", quotas: Q(null, 40, 0, 10), inclus: [] },
  { code: "consultant", nom: "Consultant", public: null, niveau: 1, prixMensuelUsd: 3, accroche: "Ancienne formule consultant.", quotas: Q(10, 0, 0, 0), inclus: [] },
];

export const formule = (code: string | null | undefined) => FORMULES.find((f) => f.code === code) ?? FORMULES.find((f) => f.code === "decouverte")!;
export const formulesPour = (p: Public) => FORMULES.filter((f) => f.public === p).sort((a, b) => a.niveau - b.niveau);

export const LIBELLE_USAGE: Record<Usage, string> = {
  analyse: "analyses d'éligibilité", redaction: "premiers jets de réponse", cv: "CV adaptés", offre: "offres techniques et financières",
};

export const debutDuMois = () => {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)).toISOString();
};
