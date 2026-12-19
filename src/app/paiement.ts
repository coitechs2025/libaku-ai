"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { organisationActive } from "@/lib/organisation";
import { estAdminPlateforme } from "@/lib/acces";
import { formulesPour } from "@/lib/formules";
import {
  activerDemande, clientAdmin, DUREES, empreinte, montantDu, normaliserReference, OPERATEURS,
  rapprocherDemande, rapprocherSms, referenceValide,
} from "@/lib/paiements";

const retour = (code: string): never => redirect(`/abonnement?r=${code}#declarer`);

// Le client declare son paiement Mobile Money. Garde-fous :
// reference unique et bien formee, 3 demandes en attente maximum par organisation,
// 6 declarations par jour maximum par utilisateur, montant fixe par la formule (jamais saisi).
export async function declarerPaiement(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/connexion");
  const { active } = await organisationActive();
  if (!active) redirect("/demarrage");

  const plan = String(formData.get("plan") ?? "");
  const mois = Number(formData.get("mois"));
  const operateur = String(formData.get("operateur") ?? "");
  const telephone = String(formData.get("telephone") ?? "").replace(/[^\d+]/g, "");
  const reference = normaliserReference(String(formData.get("reference") ?? ""));

  const { data: typeOrg } = await supabase.from("organizations").select("org_type").eq("id", active.organization_id).single();
  const formulesPermises = formulesPour(typeOrg?.org_type === "consultant" ? "consultant" : "organisation").map((f) => f.code as string);
  if (!formulesPermises.includes(plan)) retour("formule");
  if (!(DUREES as readonly number[]).includes(mois)) retour("duree");
  if (!(operateur in OPERATEURS)) retour("operateur");
  if (!/^(\+?243|0)\d{9}$/.test(telephone)) retour("telephone");
  if (!referenceValide(reference)) retour("reference");

  const admin = clientAdmin();
  const { data: org } = await admin.from("organizations").select("billing_exempt").eq("id", active.organization_id).single();
  if (org?.billing_exempt) retour("exemptee");

  const { count: enAttente } = await admin.from("payment_requests").select("id", { count: "exact", head: true })
    .eq("organization_id", active.organization_id).eq("status", "en_attente");
  if ((enAttente ?? 0) >= 3) retour("trop");
  const { count: aujourdhui } = await admin.from("payment_requests").select("id", { count: "exact", head: true })
    .eq("user_id", user.id).gte("created_at", new Date(Date.now() - 86_400_000).toISOString());
  if ((aujourdhui ?? 0) >= 6) retour("trop");

  const { data: demande, error } = await admin.from("payment_requests").insert({
    organization_id: active.organization_id,
    user_id: user.id,
    plan,
    months: mois,
    amount_usd: montantDu(plan, mois),
    operator: operateur,
    payer_phone: telephone,
    reference,
  }).select("id").single();
  if (error) retour(error.code === "23505" ? "doublon" : "erreur");

  // Si le SMS de confirmation est deja arrive, l'abonnement s'active tout de suite.
  const active_ = await rapprocherDemande(admin, demande!.id);
  revalidatePath("/", "layout");
  retour(active_ ? "active" : "attente");
}

async function exigerAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || !(await estAdminPlateforme(supabase, user.id))) throw new Error("Accès réservé à l'administration.");
  return user;
}

export async function validerDemande(formData: FormData) {
  await exigerAdmin();
  await activerDemande(clientAdmin(), String(formData.get("id")), "admin", String(formData.get("note") ?? "") || undefined);
  revalidatePath("/admin/paiements");
}

export async function rejeterDemande(formData: FormData) {
  await exigerAdmin();
  await clientAdmin().from("payment_requests")
    .update({ status: "rejete", validated_by: "admin", validated_at: new Date().toISOString(), admin_note: String(formData.get("note") ?? "") || "Paiement introuvable" })
    .eq("id", String(formData.get("id"))).eq("status", "en_attente");
  revalidatePath("/admin/paiements");
}

export async function enregistrerTaux(formData: FormData) {
  await exigerAdmin();
  const taux = Number(String(formData.get("taux") ?? "").replace(/\s/g, "").replace(",", "."));
  if (!Number.isFinite(taux) || taux < 100 || taux > 100_000) return;
  await clientAdmin().from("app_settings").upsert({ key: "taux_cdf", value: { taux }, updated_at: new Date().toISOString() });
  await rapprocherSms(clientAdmin());
  revalidatePath("/admin/paiements");
}

// Genere l'adresse secrete a laquelle le telephone transfere les SMS de paiement.
// Seule l'empreinte du jeton est conservee : l'adresse n'est affichee qu'une fois.
export async function genererAdresseSms(): Promise<{ url?: string; erreur?: string }> {
  try { await exigerAdmin(); } catch (e) { return { erreur: (e as Error).message }; }
  const jeton = randomBytes(24).toString("hex");
  await clientAdmin().from("app_settings").upsert({ key: "sms_jeton", value: { empreinte: empreinte(jeton) }, updated_at: new Date().toISOString() });
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  return { url: `${site}/api/paiements/sms?jeton=${jeton}` };
}

// Solde de credits Anthropic releve dans la Console (point de depart du solde estime).
export async function enregistrerSoldeIA(formData: FormData) {
  await exigerAdmin();
  const montant = Number(String(formData.get("montant") ?? "").replace(/\s/g, "").replace(",", "."));
  if (!Number.isFinite(montant) || montant < 0 || montant > 100_000) return;
  await clientAdmin().from("app_settings").upsert({ key: "solde_ia", value: { montant, date: new Date().toISOString() }, updated_at: new Date().toISOString() });
  revalidatePath("/admin/paiements");
}

// Interrupteur general de l'IA (analyse, redaction, lecture des annonces).
export async function basculerIA(formData: FormData) {
  await exigerAdmin();
  const actif = String(formData.get("actif")) === "1";
  await clientAdmin().from("app_settings").upsert({ key: "ia", value: { actif }, updated_at: new Date().toISOString() });
  revalidatePath("/", "layout");
}

// Phase pilote : tout est gratuit pour tous. A couper a la fin du pilote pour lancer les abonnements.
export async function basculerPilote(formData: FormData) {
  await exigerAdmin();
  const actif = String(formData.get("actif")) === "1";
  await clientAdmin().from("app_settings").upsert({ key: "pilote", value: { actif }, updated_at: new Date().toISOString() });
  revalidatePath("/", "layout");
}

// Envoi immediat des alertes groupees et du bilan du gestionnaire (bouton du Pilotage).
export async function envoyerAlertesMaintenant() {
  await exigerAdmin();
  const { tourneeQuotidienne } = await import("../../worker/alertes.mjs");
  await tourneeQuotidienne({ forcer: true });
  revalidatePath("/admin");
}
