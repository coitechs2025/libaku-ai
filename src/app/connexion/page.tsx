import { redirect } from "next/navigation";

// La connexion se fait uniquement depuis la page d'accueil (formulaire « Espace membre »).
// Cette adresse reste valable (anciens liens, favoris) et y renvoie directement.
export default async function Connexion({ searchParams }: { searchParams: Promise<{ suite?: string; next?: string }> }) {
  const { suite, next } = await searchParams;
  const cible = suite ?? next;
  redirect(cible ? `/?connexion=1&suite=${encodeURIComponent(cible)}#connexion` : "/?connexion=1#connexion");
}
