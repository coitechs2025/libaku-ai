import { NextResponse } from "next/server";
import { creerCompte } from "@/lib/inscription";

// Route stable (contrairement aux actions serveur, elle ne change pas d'identifiant a chaque deploiement).
export async function POST(req: Request) {
  let corps: Record<string, unknown>;
  try { corps = await req.json(); } catch { return NextResponse.json({ erreur: "Requête invalide." }, { status: 400 }); }
  const champ = (k: string) => (typeof corps[k] === "string" ? (corps[k] as string) : "");
  const r = await creerCompte({ profil: champ("profil"), nom: champ("nom"), organisation: champ("organisation"), email: champ("email"), motDePasse: champ("motDePasse") });
  return NextResponse.json(r);
}
