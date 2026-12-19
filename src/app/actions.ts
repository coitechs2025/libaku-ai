"use server";

import { clientAdmin as clientAdminPaiements } from "@/lib/paiements";
import { interetsValides, profilIndividuelValide } from "@/lib/individus";
import { TYPES_PIECES_AUTORISES } from "@/lib/pieces";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { COOKIE_ORG } from "@/lib/organisation";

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
  const texte = (k: string) => String(formData.get(k) ?? "").trim();
  // Profil individuel : seuls les champs qui le concernent (pas de statut juridique, budget, stade...).
  const champsIndividuels = {
    name: texte("nom"),
    headline: texte("titre").slice(0, 140) || null,
    city: texte("ville") || null,
    years_experience: nombre(formData.get("annees")),
    languages: liste(formData.get("langues")),
    countries: liste(formData.get("pays")).map((c) => c.toUpperCase()),
    language: ["fr", "en", "pt", "es"].includes(texte("langue_docs")) ? texte("langue_docs") : "auto",
    description: texte("description").slice(0, 1500) || null,
    sectors: liste(formData.get("secteurs")),
    keywords: liste(formData.get("mots_cles")),
    alert_email: texte("email_alerte") || null,
    whatsapp_number: texte("whatsapp") || null,
    profil_individuel: profilIndividuelValide(formData.get("profil_individuel")),
    interets: interetsValides(formData.getAll("interets")).length ? interetsValides(formData.getAll("interets")) : ["missions"],
  };
  if (formData.get("individuel") && champsIndividuels.name.length < 2) redirect("/profil?erreur=" + encodeURIComponent("Indiquez votre nom complet."));
  const { error } = await supabase
    .from("organizations")
    .update(formData.get("individuel") ? champsIndividuels : {
      name: String(formData.get("nom") ?? "").trim(),
      org_type: String(formData.get("type") ?? "") || null,
      legal_status: String(formData.get("statut_juridique") ?? "") || null,
      created_year: nombre(formData.get("annee_creation")),
      province: String(formData.get("province") ?? "").trim() || null,
      city: String(formData.get("ville") ?? "").trim() || null,
      website: String(formData.get("site_web") ?? "").trim() || null,
      description: String(formData.get("description") ?? "").trim().slice(0, 1500) || null,
      annual_budget_usd: nombre(formData.get("budget_annuel")),
      sectors: liste(formData.get("secteurs")),
      keywords: liste(formData.get("mots_cles")),
      countries: liste(formData.get("pays")).map((c) => c.toUpperCase()),
      amount_min_usd: nombre(formData.get("montant_min")),
      amount_max_usd: nombre(formData.get("montant_max")),
      startup_stage: String(formData.get("stade") ?? "") || null,
      technologies: liste(formData.get("technologies")),
      alert_email: String(formData.get("email_alerte") ?? "") || null,
      whatsapp_number: String(formData.get("whatsapp") ?? "") || null,
      ...(formData.get("interets_envoyes")
        ? {
            profil_individuel: profilIndividuelValide(formData.get("profil_individuel")),
            interets: interetsValides(formData.getAll("interets")).length ? interetsValides(formData.getAll("interets")) : ["missions"],
          }
        : {}),
    })
    .eq("id", id);
  if (error) redirect(`/profil?erreur=${encodeURIComponent(error.message)}`);
  // Nouveau calcul des correspondances : le profil (ou ce qui est recherche) a change.
  try {
    const { scorerOrganisation } = await import("../../worker/score.mjs");
    await scorerOrganisation(id);
  } catch (e) {
    console.error("Recalcul des correspondances impossible :", (e as Error).message);
  }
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
  if (champ === "status" && ["a_etudier", "en_cours", "soumis", "gagne", "perdu", "ignore"].includes(valeur)) {
    maj.status = valeur;
    maj.status_changed_at = new Date().toISOString();
  }
  if (champ === "feedback") maj.feedback = valeur;
  if (champ === "favori") maj.is_favorite = valeur === "true";
  if (Object.keys(maj).length) await supabase.from("matches").update(maj).eq("id", id);
  revalidatePath("/", "layout");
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
  revalidatePath("/", "layout");
}

export async function deconnexion() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

// Change l'organisation active (un compte peut en gerer jusqu'a 3).
export async function choisirOrganisation(formData: FormData) {
  const id = String(formData.get("organization_id") ?? "");
  (await cookies()).set(COOKIE_ORG, id, { httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: 60 * 60 * 24 * 365 });
  redirect("/tableau-de-bord");
}

const PIECES_AUTORISEES = TYPES_PIECES_AUTORISES;

export type ProfilComplet = {
  nom: string;
  nomMembre: string;
  type: string;
  statutJuridique: string;
  anneeCreation: string;
  effectif: string;
  province: string;
  ville: string;
  siteWeb: string;
  description: string;
  secteurs: string[];
  motsCles: string[];
  pays: string[];
  montantMin: string;
  montantMax: string;
  stade: string;
  diriges_femmes: boolean;
  fondateurs_moins_35: boolean;
  pieces: { type: string; libelle?: string; numero: string; delivreLe?: string; expireLe?: string }[];
  emailAlerte: string;
  whatsapp: string;
  references?: { titre: string; client: string; bailleur: string; fin: string; montant: string; role: string; description: string }[];
};

// Parcours de creation : cree l'organisation, son profil et son registre legal en une fois.
export async function creerEntrepriseComplete(p: ProfilComplet): Promise<{ erreur?: string; orgId?: string }> {
  const supabase = await createClient();
  const nom = p.nom.trim();
  if (nom.length < 2) return { erreur: "Le nom de l'organisation est obligatoire." };

  const { data: orgId, error } = await supabase.rpc("create_organization", {
    org_name: nom,
    member_name: p.nomMembre.trim() || null,
  });
  if (error || !orgId) {
    return { erreur: error?.message.includes("3") ? "Vous gérez déjà 3 organisations, le maximum par compte." : error?.message ?? "Création impossible." };
  }

  const n = (v: string) => { const x = Number(String(v).replace(/[\s,]/g, "")); return Number.isFinite(x) && x > 0 ? x : null; };
  const nettoie = (a: string[]) => [...new Set(a.map((s) => s.trim()).filter(Boolean))].slice(0, 30);

  const { error: e2 } = await supabase
    .from("organizations")
    .update({
      org_type: p.type || null,
      legal_status: p.statutJuridique.trim() || null,
      created_year: n(p.anneeCreation),
      employees_range: p.effectif || null,
      province: p.province.trim() || null,
      city: p.ville.trim() || null,
      website: p.siteWeb.trim() || null,
      description: p.description.trim().slice(0, 1500) || null,
      sectors: nettoie(p.secteurs),
      keywords: nettoie(p.motsCles),
      countries: p.pays.length ? nettoie(p.pays) : ["CD"],
      amount_min_usd: n(p.montantMin),
      amount_max_usd: n(p.montantMax),
      startup_stage: p.type === "startup" && p.stade ? p.stade : null,
      women_led: p.diriges_femmes,
      founders_under_35: p.fondateurs_moins_35,
      alert_email: p.emailAlerte.trim() || null,
      whatsapp_number: p.whatsapp.trim() || null,
      onboarding_completed_at: new Date().toISOString(),
    })
    .eq("id", orgId);
  if (e2) return { erreur: e2.message };

  const pieces = p.pieces
    .filter((x) => PIECES_AUTORISEES.includes(x.type) && x.numero.trim())
    .map((x) => ({
      organization_id: orgId as string,
      doc_type: x.type,
      label: x.libelle?.trim() || null,
      number: x.numero.trim().slice(0, 120),
      issued_at: x.delivreLe || null,
      expires_at: x.expireLe || null,
    }));
  if (pieces.length) {
    const { error: e3 } = await supabase.from("legal_info").insert(pieces);
    if (e3) return { erreur: e3.message };
  }

  const refs = (p.references ?? [])
    .filter((r) => r.titre.trim())
    .slice(0, 30)
    .map((r) => ({
      organization_id: orgId as string,
      title: r.titre.trim().slice(0, 200),
      client: r.client.trim() || null,
      funder: r.bailleur.trim() || null,
      year_end: n(r.fin),
      amount_usd: n(r.montant),
      role: ["titulaire", "consortium", "sous_traitant"].includes(r.role) ? r.role : null,
      description: r.description.trim().slice(0, 800) || null,
    }));
  if (refs.length) {
    const { error: e4 } = await supabase.from("org_experiences").insert(refs);
    if (e4) return { erreur: e4.message };
  }

  // Organisations des administrateurs de la plateforme (CO ITECH SOLUTIONS) : sans paiement.
  const { data: { user: createur } } = await supabase.auth.getUser();
  const admin = clientAdminPaiements();
  if (createur) {
    const { data: estAdmin } = await admin.from("platform_admins").select("user_id").eq("user_id", createur.id).maybeSingle();
    if (estAdmin) await admin.from("organizations").update({ billing_exempt: true, plan: "pilote" }).eq("id", orgId as string);
  }
  // Premiere collecte immediate : les opportunites deja connues sont notees pour ce profil.
  try {
    const { scorerOrganisation } = await import("../../worker/score.mjs");
    await scorerOrganisation(orgId as string);
  } catch (e) {
    console.error("Premiere collecte impossible :", (e as Error).message);
  }

  (await cookies()).set(COOKIE_ORG, orgId as string, { httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: 60 * 60 * 24 * 365 });
  revalidatePath("/", "layout");
  return { orgId: orgId as string };
}

// References (missions deja realisees) : servent au score et a l'analyse d'eligibilite.
export async function ajouterReference(formData: FormData) {
  const supabase = await createClient();
  const n = (v: FormDataEntryValue | null) => { const x = Number(String(v ?? "").replace(/[\s,]/g, "")); return Number.isFinite(x) && x > 0 ? x : null; };
  const role = String(formData.get("role") ?? "");
  const { error } = await supabase.from("org_experiences").insert({
    organization_id: String(formData.get("organization_id")),
    title: String(formData.get("titre") ?? "").trim().slice(0, 200),
    client: String(formData.get("client") ?? "").trim() || null,
    funder: String(formData.get("bailleur") ?? "").trim() || null,
    country: String(formData.get("pays") ?? "").trim() || "CD",
    year_start: n(formData.get("debut")),
    year_end: n(formData.get("fin")),
    amount_usd: n(formData.get("montant")),
    role: ["titulaire", "consortium", "sous_traitant"].includes(role) ? role : null,
    description: String(formData.get("description") ?? "").trim().slice(0, 800) || null,
  });
  if (error) redirect(`/profil?erreur=${encodeURIComponent(error.message)}#references`);
  revalidatePath("/profil");
  redirect("/profil?ok=1#references");
}

export async function supprimerReference(formData: FormData) {
  const supabase = await createClient();
  await supabase.from("org_experiences").delete().eq("id", String(formData.get("id")));
  revalidatePath("/profil");
  redirect("/profil#references");
}
