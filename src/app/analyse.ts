"use server";

import { revalidatePath } from "next/cache";
import { createClient as clientAdmin } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { enregistrerUsage, verifierQuota } from "@/lib/quota";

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

Réponds UNIQUEMENT avec un objet JSON valide, sans texte autour, de cette forme :
{
  "verdict": "eligible" | "partiel" | "non_eligible" | "a_verifier",
  "score_eligibilite": entier 0-100,
  "synthese": "2 à 3 phrases",
  "criteres": [{"critere": "...", "exigence": "ce que demande l'annonce", "statut": "conforme" | "non_conforme" | "a_verifier", "commentaire": "..."}],
  "forces": ["..."],
  "faiblesses": ["..."],
  "pieces_manquantes": ["..."],
  "recommandation": "go" | "go_sous_conditions" | "no_go",
  "justification_recommandation": "2 phrases",
  "actions": [{"action": "...", "echeance": "ex. J-10 avant la date limite"}],
  "partenariat": "piste de consortium ou de sous-traitance si utile, sinon chaîne vide"
}
Entre 4 et 8 critères (pays, type d'organisation, domaine, expérience similaire, capacité financière, pièces administratives, délai…).`;

function extraireJson(texte: string): Analyse | null {
  const debut = texte.indexOf("{");
  const fin = texte.lastIndexOf("}");
  if (debut < 0 || fin < debut) return null;
  try {
    const a = JSON.parse(texte.slice(debut, fin + 1));
    if (!["eligible", "partiel", "non_eligible", "a_verifier"].includes(a.verdict)) return null;
    a.score_eligibilite = Math.max(0, Math.min(100, Math.round(Number(a.score_eligibilite) || 0)));
    for (const k of ["criteres", "forces", "faiblesses", "pieces_manquantes", "actions"]) if (!Array.isArray(a[k])) a[k] = [];
    return a as Analyse;
  } catch {
    return null;
  }
}

// Lance (ou relance) l'analyse preliminaire d'eligibilite pour une correspondance.
export async function analyserEligibilite(matchId: string): Promise<{ erreur?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { erreur: "Session expirée, reconnectez-vous." };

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

  const modele = process.env.LLM_MODEL || "claude-haiku-5-5";
  let reponse: Response;
  try {
    reponse = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": cleIA, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: modele, max_tokens: 2500, system: CONSIGNE, messages: [{ role: "user", content: message }] }),
      signal: AbortSignal.timeout(90_000),
    });
  } catch {
    return { erreur: "Le service d'analyse ne répond pas. Réessayez dans un instant." };
  }
  if (!reponse.ok) return { erreur: `Analyse impossible (code ${reponse.status}).` };
  const corps = await reponse.json();
  const texte = (corps.content ?? []).map((c: { text?: string }) => c.text ?? "").join("");
  const analyse = extraireJson(texte);
  if (!analyse) return { erreur: "L'analyse reçue est incomplète. Relancez-la." };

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
