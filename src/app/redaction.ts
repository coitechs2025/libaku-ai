"use server";

import { revalidatePath } from "next/cache";
import { createClient as clientAdmin } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { enregistrerUsage, verifierQuota } from "@/lib/quota";

export type Brouillon = {
  objet: string;
  lettre_soumission: string;
  note_methodologique: { titre: string; contenu: string }[];
  references_similaires: { titre: string; client: string; annee: string; montant: string; pertinence: string }[];
  points_a_completer: string[];
};

const CONSIGNE = `Tu es l'assistant de redaction de Libaku AI. Tu prepares un PREMIER JET de reponse a une
opportunite (appel d'offres, appel a projets, subvention) pour l'organisation decrite, en francais professionnel.
Reponds UNIQUEMENT par un objet JSON valide, sans texte autour :
{
  "objet": string,                       // objet de la lettre de soumission
  "lettre_soumission": string,           // lettre complete, paragraphes separes par \\n\\n, signee au nom de l'organisation
  "note_methodologique": [ { "titre": string, "contenu": string } ],  // 5 a 7 sections : comprehension du besoin,
                                         // approche et methodologie, organisation de l'equipe, planning indicatif,
                                         // livrables, gestion des risques et qualite (paragraphes separes par \\n\\n)
  "references_similaires": [ { "titre": string, "client": string, "annee": string, "montant": string, "pertinence": string } ],
  "points_a_completer": string[]         // ce que l'organisation doit fournir ou verifier avant depot
}
Regles absolues :
- N'invente AUCUN fait : ni chiffre, ni nom de personne, ni diplome, ni certification, ni reference, ni prix.
  Si une information manque, ecris un espace reserve entre crochets, ex. [A COMPLETER : nom du chef de mission].
- "references_similaires" ne contient QUE des references presentes dans la liste fournie, classees de la plus
  pertinente a la moins pertinente (6 au maximum), avec une phrase expliquant le lien avec l'opportunite.
- Le planning reste indicatif et cale sur la duree de l'annonce si elle est connue.
- Ton sobre et concret, adapte aux bailleurs et acheteurs publics. Pas de superlatifs creux.`;

function extraireJson(texte: string): Brouillon | null {
  const debut = texte.indexOf("{");
  const fin = texte.lastIndexOf("}");
  if (debut < 0 || fin < debut) return null;
  try {
    const b = JSON.parse(texte.slice(debut, fin + 1));
    if (typeof b.lettre_soumission !== "string") return null;
    for (const k of ["note_methodologique", "references_similaires", "points_a_completer"]) if (!Array.isArray(b[k])) b[k] = [];
    b.objet = typeof b.objet === "string" ? b.objet : "";
    return b as Brouillon;
  } catch {
    return null;
  }
}

// Genere (ou regenere) le premier jet de reponse pour une correspondance.
export async function genererBrouillon(matchId: string): Promise<{ erreur?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { erreur: "Session expirée, reconnectez-vous." };

  const { data: m } = await supabase
    .from("matches")
    .select("id, organization_id, opportunities(*)")
    .eq("id", matchId)
    .maybeSingle();
  if (!m) return { erreur: "Opportunité introuvable." };

  const [{ data: org }, { data: refs }, { data: ana }] = await Promise.all([
    supabase.from("organizations").select("name, org_type, legal_status, created_year, employees_range, province, city, website, sectors, keywords, technologies, description").eq("id", m.organization_id).single(),
    supabase.from("org_experiences").select("title, client, funder, country, year_start, year_end, amount_usd, role, description").eq("organization_id", m.organization_id).order("year_end", { ascending: false }).limit(25),
    supabase.from("match_analyses").select("analysis").eq("match_id", m.id).maybeSingle(),
  ]);

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const cle = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const cleIA = process.env.ANTHROPIC_API_KEY;
  if (!cle || !cleIA) return { erreur: "Le service de rédaction n'est pas configuré." };
  const admin = clientAdmin(url, cle, { auth: { persistSession: false } });
  const refus = await verifierQuota(admin, m.organization_id, "redaction");
  if (refus) return { erreur: refus };

  const opp = m.opportunities as unknown as Record<string, unknown> & { raw_item_id: string | null };
  let texteAnnonce = "";
  if (opp.raw_item_id) {
    const { data: brut } = await admin.from("raw_items").select("content").eq("id", opp.raw_item_id).maybeSingle();
    texteAnnonce = (brut?.content ?? "").slice(0, 20000);
  }

  const message = JSON.stringify({
    date_du_jour: new Date().toISOString().slice(0, 10),
    annonce: {
      titre: opp.title_fr ?? opp.title, emetteur: opp.issuer, type: opp.opp_type, pays: opp.countries,
      date_limite: opp.deadline, montant_max: opp.amount_max, devise: opp.currency, duree_mois: opp.duration_months,
      pieces_exigees: opp.required_documents, resume: opp.summary_fr, texte_integral: texteAnnonce,
    },
    organisation: { ...org, references: refs ?? [] },
    analyse_eligibilite: ana?.analysis ?? null,
  });

  const modele = process.env.LLM_MODEL || "claude-haiku-5-5";
  let reponse: Response;
  try {
    reponse = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": cleIA, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: modele, max_tokens: 5000, system: CONSIGNE, messages: [{ role: "user", content: message }] }),
      signal: AbortSignal.timeout(110_000),
    });
  } catch {
    return { erreur: "Le service de rédaction ne répond pas. Réessayez dans un instant." };
  }
  if (!reponse.ok) return { erreur: `Rédaction impossible (code ${reponse.status}).` };
  const corps = await reponse.json();
  const texte = (corps.content ?? []).map((c: { text?: string }) => c.text ?? "").join("");
  const brouillon = extraireJson(texte);
  if (!brouillon) return { erreur: "Le brouillon reçu est incomplet. Relancez la rédaction." };

  const { error } = await admin.from("match_drafts").upsert({
    match_id: m.id,
    organization_id: m.organization_id,
    content: brouillon,
    model: modele,
    created_by: user.id,
    created_at: new Date().toISOString(),
  });
  if (error) return { erreur: error.message };

  await enregistrerUsage(admin, m.organization_id, "redaction", user.id);
  revalidatePath(`/opportunite/${matchId}/redaction`);
  return {};
}
