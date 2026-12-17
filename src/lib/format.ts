export const FAMILLES: Record<string, string> = {
  marche: "Marché",
  subvention: "Subvention",
  innovation: "Innovation",
  bourse: "Bourse",
  recherche: "Recherche",
};

export function joursRestants(deadline: string | null) {
  if (!deadline) return null;
  return Math.ceil((new Date(deadline).getTime() - Date.now()) / 86_400_000);
}

export function libelleDelai(jours: number | null) {
  if (jours === null) return "Date limite non précisée";
  if (jours < 0) return "Date limite passée";
  if (jours === 0) return "Clôture aujourd'hui";
  if (jours === 1) return "Clôture demain";
  return `Clôture dans ${jours} jours`;
}

export function montant(min: number | null, max: number | null, devise: string | null) {
  const f = (n: number) => Math.round(n).toLocaleString("fr-FR");
  const d = devise ?? "";
  if (min && max && min !== max) return `${f(min)} – ${f(max)} ${d}`.trim();
  if (max || min) return `${f((max ?? min) as number)} ${d}`.trim();
  return null;
}
