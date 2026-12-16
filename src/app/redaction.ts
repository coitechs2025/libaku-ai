"use server";

import { revalidatePath } from "next/cache";
import { createClient as clientAdmin } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { enregistrerUsage, verifierQuota } from "@/lib/quota";
import { appelerOutil, iaDisponible, MESSAGE_IA_PAUSE, modeleIA } from "@/lib/ia";

export type Brouillon = {
  objet: string;
  lettre_soumission: string;
  note_methodologique: { titre: string; contenu: string }[];
  references_similaires: { titre: string; client: string; annee: string; montant: string; pertinence: string }[];
  points_a_completer: string[];
};

const CONSIGNE = `Tu es l'assistant de redaction de Libaku AI. Tu prepares un PREMIER JET de reponse a une
opportunite (appel d'offres, appel a projets, subvention) pour l'organisation decrite, en francais professionnel.
Remplis l'outil "enregistrer_brouillon" :
- objet : objet de la lettre de soumission
- lettre_soumission : lettre complete, paragraphes separes par une ligne vide, signee au nom de l'organisation
- note_methodologique : 5 a 7 sections (comprehension du besoin, approche et methodologie, organisation de
  l'equipe, planning indicatif, livrables, gestion des risques et qualite), paragraphes separes par une ligne vide
- references_similaires : 6 au maximum
- points_a_completer : ce que l'organisation doit fournir ou verifier avant depot
Regles absolues :
- N'invente AUCUN fait : ni chiffre, ni nom de personne, ni diplome, ni certification, ni reference, ni prix.
  Si une information manque, ecris un espace reserve entre crochets, ex. [A COMPLETER : nom du chef de mission].
- "references_similaires" ne contient QUE des references presentes dans la liste fournie, classees de la plus
  pertinente a la moins pertinente (6 au maximum), avec une phrase expliquant le lien avec l'opportunite.
- Le planning reste indicatif et cale sur la duree de l'annonce si elle est connue.
- Ton sobre et concret, adapte aux bailleurs et acheteurs publics. Pas de superlatifs creux.`;

const T = { type: "string" };
const SCHEMA_BROUILLON = {
  type: "object",
  properties: {
    objet: T,
    lettre_soumission: T,
    note_methodologique: { type: "array", minItems: 3, maxItems: 8, items: { type: "object", properties: { titre: T, contenu: T }, required: ["titre", "contenu"] } },
    references_similaires: { type: "array", maxItems: 6, items: { type: "object", properties: { titre: T, client: T, annee: T, montant: T, pertinence: T }, required: ["titre", "client", "annee", "montant", "pertinence"] } },
    points_a_completer: { type: "array", items: T },
  },
  required: ["objet", "lettre_soumission", "note_methodologique", "references_similaires", "points_a_completer"],
};

// Genere (ou regenere) le premier jet de reponse pour une correspondance.
export async function genererBrouillon(matchId: string): Promise<{ erreur?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { erreur: "Session expirée, reconnectez-vous." };
  if (!(await iaDisponible())) return { erreur: MESSAGE_IA_PAUSE };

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

  const modele = modeleIA();
  const r = await appelerOutil<Brouillon>({
    usage: "redaction",
    systeme: CONSIGNE,
    message,
    outil: "enregistrer_brouillon",
    description: "Enregistre le premier jet de réponse (lettre, note méthodologique, références, points à compléter).",
    schema: SCHEMA_BROUILLON,
    maxTokens: 12000,
    delaiMs: 115_000,
  });
  if ("erreur" in r) return { erreur: r.erreur };
  const brouillon = r.donnees;
  for (const k of ["note_methodologique", "references_similaires", "points_a_completer"] as const) if (!Array.isArray(brouillon[k])) (brouillon as Record<string, unknown>)[k] = [];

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
