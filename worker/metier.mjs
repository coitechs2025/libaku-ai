// Verification « metier » par l'IA pour les profils individuels (consultants, chercheurs) :
// un mot commun (« formation », « evaluation ») ne suffit pas. Un recruteur lit le CV et l'offre et decide
// si l'expert a reellement le metier demande. Resultat garde dans score_details.metier tant que rien ne change.
import { db } from "./lib/db.mjs";

const MODELE = process.env.LLM_MODEL ?? "claude-haiku-5-5";
const PAR_APPEL = 30;
export const SEUIL_VERIF = 35; // en dessous, le score lexical suffit a ecarter l'offre

const CONSIGNE = `Tu es un recruteur senior (Nations unies, bailleurs, ONG, universites). On te donne le profil d'un
expert (extrait de son CV) et une liste d'offres. Pour CHAQUE offre, decide si cet expert a reellement le metier,
l'expertise principale et le niveau demandes, comme le ferait un comite de selection.
- retenu = true seulement si l'expertise PRINCIPALE de l'offre (le poste, la discipline, le type de mission)
  correspond a ce que l'expert a deja fait d'apres son CV. Un mot commun ne suffit pas : un expert en
  suivi-evaluation n'est pas « expert genre », ni « formateur TIC », ni « ingenieur hydraulique ».
- Pour une bourse ou un appel de recherche : retenu si le domaine et le niveau d'etudes correspondent.
- adequation : 0 a 100 (90+ profil ideal ; 70 tres bon ; 50 plausible ; moins de 40 hors profil).
- raison : une phrase de 25 mots maximum, adressee a l'expert (« Votre experience de ... correspond a ... » ou
  « Poste de ... : votre CV ne montre pas d'experience en ... »). Pas d'invention.`;

const SCHEMA = {
  type: "object",
  properties: {
    verdicts: {
      type: "array",
      items: {
        type: "object",
        properties: { id: { type: "string" }, retenu: { type: "boolean" }, adequation: { type: "number" }, raison: { type: "string" } },
        required: ["id", "retenu", "adequation", "raison"],
      },
    },
  },
  required: ["verdicts"],
};

function profil(org) {
  return [
    `Nom : ${org.name}`,
    org.headline && `Titre : ${org.headline}`,
    org.years_experience && `Annees d'experience : ${org.years_experience}`,
    (org.education ?? []).length && `Formation : ${(org.education ?? []).join(" ; ")}`,
    (org.keywords ?? []).length && `Mots-cles : ${(org.keywords ?? []).join(", ")}`,
    (org.sectors ?? []).length && `Secteurs : ${(org.sectors ?? []).join(", ")}`,
    org.cv_text && `CV (extrait) :\n${org.cv_text.slice(0, 9000)}`,
  ].filter(Boolean).join("\n");
}

async function appeler(org, lot, jusqua) {
  const offres = lot.map((x) => ({
    id: x.match_id,
    titre: x.opp.title_fr || x.opp.title,
    type: x.opp.opp_type, famille: x.opp.family, emetteur: x.opp.issuer,
    resume: (x.opp.summary_fr ?? "").slice(0, 500),
  }));
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: MODELE, max_tokens: 4000, system: CONSIGNE,
      tools: [{ name: "enregistrer_verdicts", description: "Enregistre le verdict pour chaque offre.", input_schema: SCHEMA }],
      tool_choice: { type: "tool", name: "enregistrer_verdicts" },
      messages: [{ role: "user", content: `PROFIL DE L'EXPERT\n${profil(org)}\n\nOFFRES\n${JSON.stringify(offres)}` }],
    }),
    signal: AbortSignal.timeout(Math.max(8_000, Math.min(40_000, jusqua - Date.now()))),
  });
  if (!r.ok) throw new Error(`API ${r.status} : ${(await r.text()).slice(0, 200)}`);
  const corps = await r.json();
  await db.from("ai_usage").insert({ kind: "analyse", model: MODELE, input_tokens: corps.usage?.input_tokens ?? 0, output_tokens: corps.usage?.output_tokens ?? 0 }).then(() => {}, () => {});
  const bloc = (corps.content ?? []).find((c) => c.type === "tool_use");
  return bloc?.input?.verdicts ?? [];
}

// Score final : hors metier -> 20 (masque) ; sinon melange score lexical (35 %) et jugement du recruteur (65 %).
export function combiner(lexical, v) {
  if (!v.retenu) return Math.min(lexical, 20);
  return Math.max(25, Math.min(100, Math.round(0.35 * lexical + 0.65 * Math.max(0, Math.min(100, v.adequation)))));
}

export async function verifierMetiers(orgs, oppsParId, { jusqua = Infinity, maxAppels = 4 } = {}) {
  if (!process.env.ANTHROPIC_API_KEY) return 0;
  const { data: ia } = await db.from("app_settings").select("value").eq("key", "ia").maybeSingle();
  if (ia?.value?.actif === false) return 0;
  let appels = 0, verifies = 0;
  for (const org of orgs) {
    if (org.org_type !== "consultant" || !org.onboarding_completed_at) continue;
    if (appels >= maxAppels || Date.now() > jusqua - 12_000) break;
    const { data: matchs } = await db.from("matches").select("id, opportunity_id, score, score_details").eq("organization_id", org.id);
    const aVerifier = (matchs ?? []).filter((m) => {
      const d = m.score_details ?? {};
      const lexical = d.lexical ?? m.score;
      return oppsParId.has(m.opportunity_id) && lexical >= SEUIL_VERIF && d.metier?.cle !== d.empreinte;
    }).sort((a, b) => (b.score_details?.lexical ?? b.score) - (a.score_details?.lexical ?? a.score));
    for (let i = 0; i < aVerifier.length && appels < maxAppels && Date.now() < jusqua - 12_000; i += PAR_APPEL) {
      const lot = aVerifier.slice(i, i + PAR_APPEL).map((m) => ({ match_id: m.id, m, opp: oppsParId.get(m.opportunity_id) }));
      let verdicts;
      try { appels++; verdicts = await appeler(org, lot, jusqua); } catch (e) { console.error(`[metier] ${org.name} : ${e.message}`); break; }
      const parId = new Map(verdicts.map((v) => [v.id, v]));
      for (const x of lot) {
        const v = parId.get(x.match_id);
        if (!v) continue;
        const d = x.m.score_details ?? {};
        const lexical = d.lexical ?? x.m.score;
        await db.from("matches").update({
          score: combiner(lexical, v),
          explanation: v.raison,
          score_details: { ...d, lexical, metier: { cle: d.empreinte, retenu: !!v.retenu, adequation: v.adequation } },
        }).eq("id", x.match_id);
        verifies++;
      }
    }
  }
  return verifies;
}
