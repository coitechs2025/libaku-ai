"use server";

import { revalidatePath } from "next/cache";
import { createClient as clientAdmin } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { enregistrerUsage, verifierQuota } from "@/lib/quota";
import { appelerOutil, iaDisponible, MESSAGE_IA_PAUSE, modeleIA } from "@/lib/ia";

export type Critere = { critere: string; exigence: string; statut: "conforme" | "non_conforme" | "a_verifier"; commentaire: string };
export type Analyse = {
  verdict: "eligible" | "partiel" | "non_eligible" | "a_verifier";
  score_eligibilite: number;
  synthese: string;
  criteres: Critere[];
  forces: string[];
  faiblesses: string[];
  pieces_manquantes: string[];
  recommandation: "go" | "go_sous_conditions" | "no_go";
  justification_recommandation: string;
  actions: { action: string; echeance: string }[];
  partenariat: string;
};

const CONSIGNE = `Tu es analyste senior en marchés publics et financements du développement en RDC.
On te donne une annonce (appel d'offres, subvention ou concours) et le profil d'une organisation candidate :
identité, secteurs, mots-clés, références réalisées et registre de pièces légales (numéros et dates de validité uniquement).

Réalise une ANALYSE PRÉLIMINAIRE D'ÉLIGIBILITÉ, en français, factuelle et prudente :
- Appuie-toi uniquement sur les informations fournies. N'invente aucun critère, montant ni date.
- Si l'annonce ne précise pas un point, mets le statut "a_verifier" et dis quoi vérifier dans le dossier complet (DAO, TDR).
- Les pièces légales sont "conforme" seulement si elles figurent dans le registre et ne sont pas expirées à la date limite.
- Les références comptent comme expérience similaire seulement si leur objet est réellement proche.
- Sois concret : le dirigeant doit pouvoir décider en deux minutes s'il répond ou non.

Remplis l'outil "enregistrer_analyse" avec ton analyse.
Entre 4 et 8 critères (pays, type d'organisation, domaine, expérience similaire, capacité financière, pièces administratives, délai…).`;

const TXT = { type: "string" };
const LISTE = { type: "array", items: { type: "string" } };
const SCHEMA_ANALYSE = {
  type: "object",
  properties: {
    verdict: { type: "string", enum: ["eligible", "partiel", "non_eligible", "a_verifier"] },
    score_eligibilite: { type: "integer", minimum: 0, maximum: 100 },
    synthese: TXT,
    criteres: {
      type: "array", minItems: 3, maxItems: 8,
      items: {
        type: "object",
        properties: { critere: TXT, exigence: TXT, statut: { type: "string", enum: ["conforme", "non_conforme", "a_verifier"] }, commentaire: TXT },
        required: ["critere", "exigence", "statut", "commentaire"],
      },
    },
    forces: LISTE,
    faiblesses: LISTE,
    pieces_manquantes: LISTE,
    recommandation: { type: "string", enum: ["go", "go_sous_conditions", "no_go"] },
    justification_recommandation: TXT,
    actions: { type: "array", items: { type: "object", properties: { action: TXT, echeance: TXT }, required: ["action", "echeance"] } },
    partenariat: TXT,
  },
  required: ["verdict", "score_eligibilite", "synthese", "criteres", "forces", "faiblesses", "pieces_manquantes", "recommandation", "justification_recommandation", "actions", "partenariat"],
};

function normaliserAnalyse(a: Analyse): Analyse {
  a.score_eligibilite = Math.max(0, Math.min(100, Math.round(Number(a.score_eligibilite) || 0)));
  for (const k of ["criteres", "forces", "faiblesses", "pieces_manquantes", "actions"] as const) if (!Array.isArray(a[k])) (a as Record<string, unknown>)[k] = [];
  a.partenariat = a.partenariat ?? "";
  return a;
}

// Lance (ou relance) l'analyse preliminaire d'eligibilite pour une correspondance.
export async function analyserEligibilite(matchId: string): Promise<{ erreur?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { erreur: "Session expirée, reconnectez-vous." };
  if (!(await iaDisponible())) return { erreur: MESSAGE_IA_PAUSE };

  // La RLS garantit que l'utilisateur appartient bien a l'organisation de cette correspondance.
  const { data: m } = await supabase
    .from("matches")
    .select("id, organization_id, opportunity_id, opportunities(*)")
    .eq("id", matchId)
    .maybeSingle();
  if (!m) return { erreur: "Opportunité introuvable." };

  const [{ data: org }, { data: refs }, { data: legal }] = await Promise.all([
    supabase.from("organizations").select("name, org_type, legal_status, created_year, employees_range, province, city, countries, sectors, keywords, description, annual_budget_usd, amount_min_usd, amount_max_usd, women_led, founders_under_35, startup_stage").eq("id", m.organization_id).single(),
    supabase.from("org_experiences").select("title, client, funder, country, year_start, year_end, amount_usd, role, description").eq("organization_id", m.organization_id).order("year_end", { ascending: false }).limit(15),
    supabase.from("legal_info").select("doc_type, label, number, expires_at").eq("organization_id", m.organization_id),
  ]);

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const cle = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const cleIA = process.env.ANTHROPIC_API_KEY;
  if (!cle || !cleIA) return { erreur: "Le service d'analyse n'est pas configuré." };
  const admin = clientAdmin(url, cle, { auth: { persistSession: false } });
  const refus = await verifierQuota(admin, m.organization_id, "analyse");
  if (refus) return { erreur: refus };

  const opp = m.opportunities as unknown as Record<string, unknown> & { raw_item_id: string | null };
  let texteAnnonce = "";
  if (opp.raw_item_id) {
    const { data: brut } = await admin.from("raw_items").select("content").eq("id", opp.raw_item_id).maybeSingle();
    texteAnnonce = (brut?.content ?? "").slice(0, 14000);
  }

  const pieces = (legal ?? []).map((l) => ({
    piece: l.doc_type, intitule: l.label, numero_renseigne: !!l.number, valable_jusqu_au: l.expires_at ?? "sans date",
  }));
  const message = JSON.stringify({
    date_du_jour: new Date().toISOString().slice(0, 10),
    annonce: {
      titre: opp.title, emetteur: opp.issuer, famille: opp.family, type: opp.opp_type, pays: opp.countries,
      date_limite: opp.deadline, montant_min: opp.amount_min, montant_max: opp.amount_max, devise: opp.currency,
      pieces_exigees: opp.required_documents, types_eligibles: opp.eligible_org_types, cofinancement_pct: opp.cofinancing_pct,
      consortium_accepte: opp.is_consortium, resume: opp.summary_fr, texte_integral: texteAnnonce,
    },
    organisation: { ...org, references: refs ?? [], registre_legal: pieces },
  });

  const modele = modeleIA();
  const r = await appelerOutil<Analyse>({
    usage: "analyse",
    systeme: CONSIGNE,
    message,
    outil: "enregistrer_analyse",
    description: "Enregistre l'analyse préliminaire d'éligibilité de l'organisation pour cette opportunité.",
    schema: SCHEMA_ANALYSE,
    maxTokens: 6000,
    delaiMs: 100_000,
  });
  if ("erreur" in r) return { erreur: r.erreur };
  const analyse = normaliserAnalyse(r.donnees);

  const { error } = await admin.from("match_analyses").upsert({
    match_id: m.id,
    organization_id: m.organization_id,
    verdict: analyse.verdict,
    eligibility_score: analyse.score_eligibilite,
    analysis: analyse,
    model: modele,
    created_by: user.id,
    created_at: new Date().toISOString(),
  });
  if (error) return { erreur: error.message };

  await enregistrerUsage(admin, m.organization_id, "analyse", user.id);
  revalidatePath(`/opportunite/${matchId}`);
  return {};
}
