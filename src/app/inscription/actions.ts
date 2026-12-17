"use server";

import { clientAdmin } from "@/lib/paiements";

export type ResultatCompte = { ok?: true; existe?: true; erreur?: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/*
 * Creation du compte d'acces cote serveur, adresse validee d'office :
 * l'inscription ne depend plus de la reception d'un e-mail de confirmation
 * (le service d'envoi gratuit de Supabase est limite a quelques messages par heure).
 * Le navigateur ouvre ensuite la session avec le mot de passe choisi.
 */
export async function creerCompte(entree: {
  profil: string; nom: string; organisation: string; email: string; motDePasse: string; piege?: string;
}): Promise<ResultatCompte> {
  if (entree.piege) return { erreur: "Inscription refusée." }; // champ invisible rempli par un robot
  const profil = entree.profil === "consultant" ? "consultant" : "organisation";
  const email = entree.email.trim().toLowerCase();
  const nom = entree.nom.trim().slice(0, 120);
  const organisation = entree.organisation.trim().slice(0, 160);
  if (!EMAIL.test(email) || email.length > 200) return { erreur: "Adresse e-mail invalide." };
  if (nom.length < 2) return { erreur: "Indiquez votre nom complet." };
  if (profil === "organisation" && organisation.length < 2) return { erreur: "Indiquez le nom de l'organisation." };
  if (entree.motDePasse.length < 8 || entree.motDePasse.length > 72) return { erreur: "Le mot de passe doit contenir entre 8 et 72 caractères." };

  let admin;
  try { admin = clientAdmin(); } catch { return { erreur: "Service momentanément indisponible. Réessayez dans un instant." }; }

  const { error } = await admin.auth.admin.createUser({
    email,
    password: entree.motDePasse,
    email_confirm: true,
    user_metadata: { full_name: nom, org_name: profil === "organisation" ? organisation : "", profil_type: profil },
  });
  if (error) {
    const m = error.message.toLowerCase();
    if (m.includes("already") || m.includes("registered") || m.includes("exists") || (error as { code?: string }).code === "email_exists") return { existe: true };
    if (m.includes("password")) return { erreur: "Mot de passe trop faible : utilisez au moins 8 caractères avec lettres et chiffres." };
    console.error("Inscription impossible :", error.message);
    return { erreur: "Création du compte impossible pour le moment. Réessayez dans un instant." };
  }
  return { ok: true };
}
