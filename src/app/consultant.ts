"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { COOKIE_ORG } from "@/lib/organisation";
import { analyserCV, texteDuPdf, type CVExtrait } from "@/lib/cv";
import { clientAdmin } from "@/lib/paiements";
import { interetsValides, profilIndividuelValide, INTERETS_PAR_DEFAUT } from "@/lib/individus";

const MAX_CV = 5 * 1024 * 1024;

// 1. Lecture du CV televerse : on renvoie les champs pre-remplis (rien n'est encore enregistre).
export async function lireCV(formData: FormData): Promise<{ extrait?: CVExtrait; erreur?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { erreur: "Session expirée, reconnectez-vous." };
  const fichier = formData.get("cv");
  if (!(fichier instanceof File) || fichier.size === 0) return { erreur: "Choisissez votre CV au format PDF." };
  if (fichier.type !== "application/pdf" && !fichier.name.toLowerCase().endsWith(".pdf")) return { erreur: "Le CV doit être un fichier PDF." };
  if (fichier.size > MAX_CV) return { erreur: "Le CV dépasse 5 Mo." };
  try {
    const texte = await texteDuPdf(new Uint8Array(await fichier.arrayBuffer()));
    if (texte.replace(/\s/g, "").length < 200) {
      return { erreur: "Ce PDF ne contient pas de texte lisible (CV scanné en image). Exportez votre CV en PDF depuis Word, ou remplissez les champs vous-même." };
    }
    return { extrait: analyserCV(texte) };
  } catch {
    return { erreur: "Lecture du PDF impossible. Vérifiez le fichier ou remplissez les champs vous-même." };
  }
}

export type ProfilConsultant = {
  nom: string; titre: string; telephone: string; email: string; ville: string; pays: string[];
  annees: number | null; langues: string[]; formation: string[]; secteurs: string[]; motsCles: string[]; resume: string;
  profilIndividuel?: string; interets?: string[];
};

// 2. Creation du profil consultant (une « organisation » de type consultant, sans pieces legales).
export async function creerConsultant(p: ProfilConsultant): Promise<{ orgId?: string; erreur?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { erreur: "Session expirée, reconnectez-vous." };
  if (!p.nom.trim()) return { erreur: "Indiquez votre nom complet." };

  const { data: orgId, error } = await supabase.rpc("create_organization", { org_name: p.nom.trim(), member_name: p.nom.trim() });
  if (error) return { erreur: error.message.includes("limite") ? "Vous avez déjà 3 profils sur ce compte." : error.message };

  const { error: e2 } = await supabase.from("organizations").update({
    org_type: "consultant",
    headline: p.titre.trim().slice(0, 160) || null,
    description: p.resume.trim().slice(0, 1500) || null,
    city: p.ville.trim() || null,
    countries: p.pays.slice(0, 20),
    years_experience: p.annees ?? null,
    languages: p.langues.slice(0, 12),
    education: p.formation.map((f) => f.slice(0, 200)).slice(0, 12),
    sectors: p.secteurs.slice(0, 10),
    keywords: p.motsCles.map((m) => m.slice(0, 60)).slice(0, 30),
    alert_email: p.email.trim() || user.email,
    whatsapp_number: p.telephone.trim() || null,
    onboarding_completed_at: new Date().toISOString(),
    profil_individuel: profilIndividuelValide(p.profilIndividuel),
    interets: interetsValides(p.interets).length ? interetsValides(p.interets) : INTERETS_PAR_DEFAUT[profilIndividuelValide(p.profilIndividuel)],
  }).eq("id", orgId as string);
  if (e2) return { erreur: e2.message };

  (await cookies()).set(COOKIE_ORG, orgId as string, { httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: 60 * 60 * 24 * 365 });
  return { orgId: orgId as string };
}

// 3. Apres televersement du CV dans l'espace prive : texte enregistre pour le score, puis premiere collecte.
export async function finaliserConsultant(orgId: string, chemin: string | null): Promise<{ erreur?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { erreur: "Session expirée, reconnectez-vous." };
  const { data: membre } = await supabase.from("members").select("role").eq("organization_id", orgId).eq("user_id", user.id).maybeSingle();
  if (!membre) return { erreur: "Profil introuvable." };

  const admin = clientAdmin();
  if (chemin && chemin.startsWith(`${orgId}/`)) {
    const { data: fichier } = await admin.storage.from("cv").download(chemin);
    if (fichier) {
      try {
        const texte = await texteDuPdf(new Uint8Array(await fichier.arrayBuffer()));
        await admin.from("organizations").update({ cv_text: texte.slice(0, 40_000), cv_path: chemin, cv_updated_at: new Date().toISOString() }).eq("id", orgId);
      } catch { /* le profil reste utilisable sans le texte du CV */ }
    }
  }
  // Administrateurs de la plateforme : profil exempte de paiement.
  const { data: estAdmin } = await admin.from("platform_admins").select("user_id").eq("user_id", user.id).maybeSingle();
  if (estAdmin) await admin.from("organizations").update({ billing_exempt: true, plan: "pilote" }).eq("id", orgId);

  try {
    const { scorerOrganisation } = await import("../../worker/score.mjs");
    // Budget court : l'inscrit attend ; la verification du reste se fera a la collecte suivante.
    await scorerOrganisation(orgId, { jusqua: Date.now() + 35_000, maxAppels: 3 });
  } catch (e) {
    console.error("Premiere collecte consultant impossible :", (e as Error).message);
  }
  revalidatePath("/", "layout");
  return {};
}

// Remplacement du CV depuis le profil.
export async function mettreAJourCV(orgId: string, chemin: string): Promise<{ erreur?: string }> {
  return finaliserConsultant(orgId, chemin);
}
