// Verification « metier » par l'IA pour les profils individuels (consultants, chercheurs) :
// un mot commun (« formation », « evaluation ») ne suffit pas. Un recruteur lit le CV et l'offre et decide
// si l'expert a reellement le metier demande. Resultat garde dans score_details.metier tant que rien ne change.
import { db } from "./lib/db.mjs";

const MODELE = process.env.LLM_MODEL ?? "claude-haiku-5-5";
const PAR_APPEL = 30;
export const SEUIL_VERIF = 25; // toute offre proposee est verifiee

const CONSIGNE_INDIVIDU = `Tu es un recruteur senior (Nations unies, bailleurs, ONG, universites). On te donne le profil
d'une PERSONNE (extrait de son CV, son statut et ce qu'elle recherche) et une liste d'offres. Pour CHAQUE offre, decide
comme un comite de selection si cette personne est reellement la cible de l'offre.
- Mission, poste d'expert, consultance : retenu = true seulement si l'expertise PRINCIPALE demandee (le metier, la
  discipline, le type de mission) correspond a ce que la personne a deja fait d'apres son CV. Un mot commun ne suffit
  pas : un expert en suivi-evaluation n'est ni « expert genre », ni « formateur TIC », ni « ingenieur hydraulique ».
- Bourse d'etudes (licence, master, MBA, doctorat) : retenu seulement si la personne est etudiante, jeune diplomee ou
  enseignante-chercheuse ET que le diplome vise est le niveau SUIVANT du sien dans son domaine. Un professionnel
  confirme (plus de 8 ans d'experience) ou deja titulaire de ce niveau n'est pas la cible : retenu = false.
- Fellowship, programme d'echange ou de leadership pour professionnels : retenu si le domaine et le niveau
  d'experience correspondent et que rien dans l'annonce ne l'exclut (age, nationalite, statut).
- Appel de recherche : retenu si la personne est chercheuse ou a une production de recherche dans ce domaine.
- adequation : 0 a 100 (90+ profil ideal ; 70 tres bon ; 50 plausible ; moins de 40 hors profil).
- raison : une phrase de 25 mots maximum, adressee a la personne (« Votre experience de ... correspond a ... » ou
  « Poste de ... : votre CV ne montre pas d'experience en ... »). Aucune invention.`;

const CONSIGNE_ORGANISATION = `Tu es le directeur des offres d'un cabinet de conseil qui decide a quels appels repondre. On te
donne le profil d'une ORGANISATION (type, secteurs, description, references) et une liste d'opportunites. Pour CHAQUE
opportunite, decide si cette organisation a une chance reelle d'etre retenue.
- retenu = true seulement si le coeur de l'opportunite (travaux, fournitures, services, programme finance) releve du
  metier de l'organisation d'apres sa description et ses references, ET si son type est admissible (une ONG ne livre
  pas de travaux de genie civil ; une startup du numerique ne recoit pas un marche de BTP ; un appel reserve aux
  consultants individuels n'est pas pour une organisation).
- Un mot commun (« formation », « appui », « etude ») ne suffit pas.
- adequation : 0 a 100 (90+ coeur de metier avec references proches ; 70 tres bon ; 50 plausible ; moins de 40 hors metier).
- raison : une phrase de 25 mots maximum, adressee a l'organisation. Aucune invention.`;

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

const individu = (org) => org.org_type === "consultant";
const PROFILS = { consultant: "consultant independant", enseignant_chercheur: "enseignant ou chercheur", etudiant: "etudiant ou jeune diplome" };

async function profil(org) {
  if (individu(org)) {
    return [
      `Nom : ${org.name}`,
      `Statut : ${PROFILS[org.profil_individuel] ?? "consultant independant"}`,
      `Recherche : ${(org.interets ?? []).join(", ") || "missions"}`,
      org.headline && `Titre : ${org.headline}`,
      org.years_experience && `Annees d'experience : ${org.years_experience}`,
      (org.education ?? []).length && `Diplomes : ${(org.education ?? []).join(" ; ")}`,
      (org.keywords ?? []).length && `Mots-cles : ${(org.keywords ?? []).join(", ")}`,
      org.cv_text && `CV (extrait) :\n${org.cv_text.slice(0, 9000)}`,
    ].filter(Boolean).join("\n");
  }
  const { data: refs } = await db.from("org_experiences").select("title, client, year_end").eq("organization_id", org.id).order("year_end", { ascending: false }).limit(15);
  return [
    `Nom : ${org.name}`,
    `Type : ${org.org_type ?? "?"}${org.legal_status ? ` (${org.legal_status})` : ""}`,
    (org.countries ?? []).length && `Pays d'intervention : ${(org.countries ?? []).join(", ")}`,
    (org.sectors ?? []).length && `Secteurs : ${(org.sectors ?? []).join(", ")}`,
    (org.keywords ?? []).length && `Mots-cles : ${(org.keywords ?? []).join(", ")}`,
    (org.technologies ?? []).length && `Technologies : ${(org.technologies ?? []).join(", ")}`,
    org.description && `Description : ${org.description.slice(0, 2500)}`,
    (refs ?? []).length && `References : ${(refs ?? []).map((r) => `${r.title}${r.client ? ` (${r.client}${r.year_end ? `, ${r.year_end}` : ""})` : ""}`).join(" ; ")}`,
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
      model: MODELE, max_tokens: 4000, system: individu(org) ? CONSIGNE_INDIVIDU : CONSIGNE_ORGANISATION,
      tools: [{ name: "enregistrer_verdicts", description: "Enregistre le verdict pour chaque offre.", input_schema: SCHEMA }],
      tool_choice: { type: "tool", name: "enregistrer_verdicts" },
      messages: [{ role: "user", content: `PROFIL\n${await profil(org)}\n\nOFFRES\n${JSON.stringify(offres)}` }],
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

export async function verifierMetiers(orgs, oppsParId, { jusqua = Infinity, maxAppels = 6 } = {}) {
  if (!process.env.ANTHROPIC_API_KEY) return 0;
  const { data: ia } = await db.from("app_settings").select("value").eq("key", "ia").maybeSingle();
  if (ia?.value?.actif === false) return 0;
  // 1. Lots a verifier, toutes organisations confondues (profils individuels d'abord, puis meilleurs scores).
  const lots = [];
  for (const org of [...orgs].sort((a, b) => Number(individu(b)) - Number(individu(a)))) {
    if (!org.onboarding_completed_at) continue;
    const { data: matchs } = await db.from("matches").select("id, opportunity_id, score, score_details").eq("organization_id", org.id);
    const aVerifier = (matchs ?? []).filter((m) => {
      const d = m.score_details ?? {};
      return oppsParId.has(m.opportunity_id) && (d.lexical ?? m.score) >= SEUIL_VERIF && d.metier?.cle !== d.empreinte;
    }).sort((a, b) => (b.score_details?.lexical ?? b.score) - (a.score_details?.lexical ?? a.score));
    for (let i = 0; i < aVerifier.length; i += PAR_APPEL) lots.push({ org, lot: aVerifier.slice(i, i + PAR_APPEL).map((m) => ({ match_id: m.id, m, opp: oppsParId.get(m.opportunity_id) })) });
  }
  // 2. Appels en parallele (3 a la fois), dans le budget de temps.
  let verifies = 0;
  const choisis = lots.slice(0, maxAppels);
  for (let i = 0; i < choisis.length; i += 3) {
    if (Date.now() > jusqua - 12_000) break;
    await Promise.all(choisis.slice(i, i + 3).map(async ({ org, lot }) => {
      let verdicts;
      try { verdicts = await appeler(org, lot, jusqua); } catch (e) { console.error(`[metier] ${org.name} : ${e.message}`); return; }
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
    }));
  }
  return verifies;
}
