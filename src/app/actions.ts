"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

function liste(valeur: FormDataEntryValue | null): string[] {
  return String(valeur ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function nombre(valeur: FormDataEntryValue | null): number | null {
  const n = Number(String(valeur ?? "").replace(/\s/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
}

// Etape 1 de l'inscription : creer l'entreprise (l'utilisateur en devient admin).
export async function creerEntreprise(formData: FormData) {
  const supabase = await createClient();
  const nom = String(formData.get("nom") ?? "").trim();
  const nomMembre = String(formData.get("nom_membre") ?? "").trim() || null;

  const { data: orgId, error } = await supabase.rpc("create_organization", {
    org_name: nom,
    member_name: nomMembre,
  });
  if (error || !orgId) {
    redirect(`/demarrage?erreur=${encodeURIComponent(error?.message ?? "creation impossible")}`);
  }

  await supabase
    .from("organizations")
    .update({
      org_type: String(formData.get("type") ?? "") || null,
      sectors: liste(formData.get("secteurs")),
      keywords: liste(formData.get("mots_cles")),
      countries: liste(formData.get("pays")).length ? liste(formData.get("pays")) : ["CD"],
      alert_email: String(formData.get("email_alerte") ?? "") || null,
      whatsapp_number: String(formData.get("whatsapp") ?? "") || null,
    })
    .eq("id", orgId);

  redirect("/tableau-de-bord");
}

// Mise a jour du profil (reserve aux admins par la RLS).
export async function mettreAJourProfil(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("id"));
  const { error } = await supabase
    .from("organizations")
    .update({
      name: String(formData.get("nom") ?? "").trim(),
      org_type: String(formData.get("type") ?? "") || null,
      legal_status: String(formData.get("statut_juridique") ?? "") || null,
      created_year: nombre(formData.get("annee_creation")),
      annual_budget_usd: nombre(formData.get("budget_annuel")),
      sectors: liste(formData.get("secteurs")),
      keywords: liste(formData.get("mots_cles")),
      countries: liste(formData.get("pays")),
      amount_min_usd: nombre(formData.get("montant_min")),
      amount_max_usd: nombre(formData.get("montant_max")),
      startup_stage: String(formData.get("stade") ?? "") || null,
      technologies: liste(formData.get("technologies")),
      alert_email: String(formData.get("email_alerte") ?? "") || null,
      whatsapp_number: String(formData.get("whatsapp") ?? "") || null,
    })
    .eq("id", id);
  if (error) redirect(`/profil?erreur=${encodeURIComponent(error.message)}`);
  revalidatePath("/profil");
  redirect("/profil?ok=1");
}

// Registre legal : uniquement des numeros et des dates, jamais de fichier.
export async function ajouterInfoLegale(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.from("legal_info").insert({
    organization_id: String(formData.get("organization_id")),
    doc_type: String(formData.get("doc_type")),
    label: String(formData.get("label") ?? "") || null,
    number: String(formData.get("number") ?? "") || null,
    issuer: String(formData.get("issuer") ?? "") || null,
    issued_at: String(formData.get("issued_at") ?? "") || null,
    expires_at: String(formData.get("expires_at") ?? "") || null,
  });
  if (error) redirect(`/profil?erreur=${encodeURIComponent(error.message)}`);
  revalidatePath("/profil");
  redirect("/profil?ok=1");
}

// Suivi d'une opportunite : statut, favori, avis sur la pertinence.
export async function mettreAJourSuivi(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("match_id"));
  const champ = String(formData.get("champ"));
  const valeur = String(formData.get("valeur"));

  const maj: Record<string, unknown> = {};
  if (champ === "status") maj.status = valeur;
  if (champ === "feedback") maj.feedback = valeur;
  if (champ === "favori") maj.is_favorite = valeur === "true";
  if (Object.keys(maj).length) await supabase.from("matches").update(maj).eq("id", id);
  revalidatePath("/tableau-de-bord");
}

// Bouton "Signaler une erreur" sur une annonce.
export async function signalerErreur(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.from("error_reports").insert({
    opportunity_id: String(formData.get("opportunity_id")),
    reported_by: user.id,
    reason: String(formData.get("reason") ?? "autre"),
  });
  revalidatePath("/tableau-de-bord");
}

export async function deconnexion() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
