// Adresse e-mail telle que Supabase l'enregistre : sans espaces, en minuscules,
// sans le point ou la virgule tapes par erreur a la fin (« nom@gmail.com. »).
export function normaliserEmail(saisie: string) {
  return saisie.trim().toLowerCase().replace(/\s+/g, "").replace(/[.,;]+$/, "");
}
