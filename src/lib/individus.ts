// Profils individuels (un « profil » de type consultant en base) et ce qu'ils recherchent.
export type ProfilIndividuel = "consultant" | "enseignant_chercheur" | "etudiant";
export type Interet = "missions" | "recherche" | "bourses";

export const PROFILS_INDIVIDUELS: { code: ProfilIndividuel; nom: string; aide: string }[] = [
  { code: "consultant", nom: "Consultant indépendant", aide: "Expert individuel, national ou international" },
  { code: "enseignant_chercheur", nom: "Enseignant ou chercheur", aide: "Professeur, chercheur, doctorant, postdoctorant" },
  { code: "etudiant", nom: "Étudiant ou jeune diplômé", aide: "Licence, master, doctorat à venir" },
];

export const INTERETS: { code: Interet; nom: string; aide: string }[] = [
  { code: "missions", nom: "Missions de consultance", aide: "Termes de référence, avis aux consultants individuels" },
  { code: "recherche", nom: "Appels de recherche", aide: "Projets et subventions de recherche, fellowships, résidences" },
  { code: "bourses", nom: "Bourses", aide: "Études, master, doctorat, postdoc, mobilité" },
];

export const INTERETS_PAR_DEFAUT: Record<ProfilIndividuel, Interet[]> = {
  consultant: ["missions"],
  enseignant_chercheur: ["recherche", "bourses"],
  etudiant: ["bourses"],
};

export const profilIndividuelValide = (v: unknown): ProfilIndividuel =>
  v === "enseignant_chercheur" || v === "etudiant" ? v : "consultant";
export const interetsValides = (v: unknown): Interet[] =>
  (Array.isArray(v) ? v : []).filter((x): x is Interet => x === "missions" || x === "recherche" || x === "bourses");
export const nomProfilIndividuel = (v: string | null | undefined) =>
  PROFILS_INDIVIDUELS.find((p) => p.code === v)?.nom ?? "Consultant indépendant";
