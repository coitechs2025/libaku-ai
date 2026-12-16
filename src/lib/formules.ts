// Formules d'abonnement de Libaku AI. Modifier un prix ou un quota se fait ici.
// null = illimite (ou « sur devis » pour le prix).

export type CodeFormule = "decouverte" | "consultant" | "essentiel" | "pro" | "cabinet" | "pilote";
export type Usage = "analyse" | "redaction";

export type Formule = {
  code: CodeFormule;
  nom: string;
  prixMensuelUsd: number | null;
  accroche: string;
  quotas: Record<Usage, number | null>;
  inclus: string[];
  publique: boolean;
};

export const FORMULES: Formule[] = [
  {
    code: "decouverte", nom: "Découverte", prixMensuelUsd: 0, publique: true,
    accroche: "Pour découvrir la veille Libaku.",
    quotas: { analyse: 0, redaction: 0 },
    inclus: ["Première collecte d'opportunités offerte", "Score de pertinence expliqué", "Suivi des candidatures et calendrier", "Fiche de références en PDF"],
  },
  {
    code: "consultant", nom: "Consultant", prixMensuelUsd: 9, publique: true,
    accroche: "Pour les consultants indépendants qui cherchent des missions.",
    quotas: { analyse: 5, redaction: 0 },
    inclus: ["Missions de consultance individuelle en continu", "Sélection d'après votre CV", "5 analyses d'éligibilité par mois", "Suivi des candidatures et calendrier"],
  },
  {
    code: "essentiel", nom: "Essentiel", prixMensuelUsd: 29, publique: true,
    accroche: "Pour les PME et ONG qui répondent régulièrement.",
    quotas: { analyse: 10, redaction: 2 },
    inclus: ["Nouvelles opportunités en continu", "10 analyses d'éligibilité par mois", "Rapports de décision en PDF", "2 premiers jets de réponse par mois"],
  },
  {
    code: "pro", nom: "Pro", prixMensuelUsd: 99, publique: true,
    accroche: "Pour les équipes qui montent beaucoup de dossiers.",
    quotas: { analyse: null, redaction: 10 },
    inclus: ["Tout Essentiel", "Analyses d'éligibilité illimitées", "10 premiers jets de réponse par mois", "Jusqu'à 3 organisations par compte"],
  },
  {
    code: "cabinet", nom: "Cabinet", prixMensuelUsd: null, publique: true,
    accroche: "Pour les cabinets de conseil et les institutions.",
    quotas: { analyse: null, redaction: 40 },
    inclus: ["Tout Pro", "40 premiers jets de réponse par mois", "Plus de 3 organisations clientes sur demande", "Accompagnement au montage de dossiers"],
  },
  {
    code: "pilote", nom: "Pilote", prixMensuelUsd: 0, publique: false,
    accroche: "Accès de la phase pilote (équivalent Pro).",
    quotas: { analyse: null, redaction: 10 },
    inclus: [],
  },
];

export const formule = (code: string | null | undefined) => FORMULES.find((f) => f.code === code) ?? FORMULES[0];

export const LIBELLE_USAGE: Record<Usage, string> = { analyse: "analyses d'éligibilité", redaction: "premiers jets de réponse" };

export const debutDuMois = () => {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)).toISOString();
};
