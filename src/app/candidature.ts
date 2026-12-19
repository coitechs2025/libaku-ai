"use server";

import { revalidatePath } from "next/cache";
import { createClient as clientAdmin } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { enregistrerUsage, verifierQuota } from "@/lib/quota";
import { appelerOutil, iaDisponible, MESSAGE_IA_PAUSE, modeleIA } from "@/lib/ia";
import { NOM_LANGUE, SEUIL_CANDIDATURE, type Candidature, type LangueDoc, type OffreFinanciere, type OffreTechnique, type Pieces } from "@/lib/candidature";

const CONSIGNE = `Tu es un recruteur senior et redacteur de candidatures pour les Nations unies, la Banque mondiale,
les ONG internationales, les bailleurs et les universites. Tu prepares pour un expert un DOSSIER DE CANDIDATURE
cible sur UNE offre precise : son CV reecrit pour cette offre et sa lettre de motivation. Le resultat doit pouvoir
etre envoye apres une simple relecture : niveau cabinet de recrutement international, jamais generique.

METHODE
1. Lis l'annonce (et son texte integral) : repere les 6 a 10 exigences decisives (diplome, annees d'experience,
   expertises techniques, contexte pays, langues, livrables) et le vocabulaire exact des termes de reference.
2. Lis le CV original en entier. Pour chaque exigence, cherche la preuve la plus forte dans le CV.
3. Reconstruis le CV autour de ces preuves :
   - titre_cible : l'intitule de la mission ou de l'expertise recherchee, adapte au parcours reel
     (ex. « Expert en passation des marches publics | Montage de DAO pour bailleurs internationaux »).
   - coordonnees : e-mail, telephone, ville et pays, LinkedIn, tels qu'ils figurent dans le CV (l'e-mail du compte
     est fourni si le CV n'en contient pas). Aucune coordonnee inventee.
   - profil : 4 a 5 lignes, a la 3e personne ou sans pronom, qui repondent directement a l'offre : annees
     d'experience reelles, domaines, types de clients ou bailleurs, contexte geographique, valeur apportee a CETTE mission.
   - atouts : 3 a 5 arguments, chacun = un titre court (le besoin de l'offre) + la preuve tiree du CV
     (organisation, projet, resultat, annee).
   - competences : 3 a 5 groupes, dans l'ordre d'importance pour l'offre, avec le vocabulaire des TdR quand
     le CV le justifie.
   - experiences : les postes les plus pertinents pour l'offre (5 a 8), du plus recent au plus ancien.
     Pour chacun : 3 a 5 realisations commencant par un verbe d'action au passe, orientees resultats,
     reformulees pour faire ressortir ce que l'offre demande. Garde EXACTEMENT les intitules, organisations,
     lieux et dates du CV. contexte : une ligne (projet, bailleur, budget) seulement si le CV le dit, sinon vide.
   - autres_experiences : les postes moins pertinents, en une ligne chacun (rien n'est supprime du parcours).
   - formation, certifications, langues, outils : repris du CV, les plus utiles a l'offre en premier.
4. Lettre de motivation, UNIQUEMENT si "pieces_a_produire.lettre" est vrai (sinon laisse tous ses champs vides) (330 a 420 mots, 4 a 5 paragraphes separes par une ligne vide) :
   - accroche qui cite la mission precise et l'enjeu concret pour l'organisation (pas de formule de politesse creuse) ;
   - deux ou trois preuves chiffrees ou nommees tirees du CV, reliees aux livrables de l'offre ;
   - ce que l'expert apporte de specifique (connaissance du pays, des procedures du bailleur, du secteur) ;
   - disponibilite et conclusion sobre. Signature : nom de l'expert.
   - destinataire : le service ou l'organisme de l'annonce (lignes separees par \\n) ; reference : numero de
     l'avis s'il existe, sinon vide ; lieu_date : ville de l'expert et date du jour.
5. adequation : chaque exigence decisive -> la preuve trouvee dans le CV et un niveau (fort, partiel, absent).
6. conseils : 3 a 6 points concrets a verifier ou completer avant l'envoi (ecart a combler, piece exigee,
   format impose par le bailleur, reference a joindre...).

REGLES ABSOLUES
- N'invente RIEN : aucun diplome, employeur, date, chiffre, budget, resultat, certification ou langue absent du CV.
  Tu peux reformuler, reordonner, regrouper et mettre en valeur ; jamais ajouter de faits.
  Si une exigence n'est pas couverte, dis-le dans adequation (niveau absent) et dans conseils, pas dans le CV.
- Langue : {LANGUE} Remplis le champ langue avec le code correspondant (fr, en, pt ou es).
  Adequation et conseils restent en francais.
- Bannis les cliches : « dynamique », « passionne », « motive », « rigoureux et organise », « je me permets »,
  « fort de », « n'hesitez pas ». Pas de superlatifs sans preuve.
- Style : precis, sobre, professionnel ; phrases courtes ; dates au format du CV.`;

const T = { type: "string" };
const LISTE = { type: "array", items: T };
const SCHEMA = {
  type: "object",
  properties: {
    langue: { type: "string", enum: ["fr", "en", "pt", "es"] },
    cv: {
      type: "object",
      properties: {
        nom: T, titre_cible: T, coordonnees: LISTE, profil: T,
        atouts: { type: "array", maxItems: 5, items: { type: "object", properties: { titre: T, preuve: T }, required: ["titre", "preuve"] } },
        competences: { type: "array", maxItems: 6, items: { type: "object", properties: { domaine: T, elements: LISTE }, required: ["domaine", "elements"] } },
        experiences: { type: "array", maxItems: 9, items: { type: "object", properties: { poste: T, organisation: T, lieu: T, periode: T, contexte: T, realisations: LISTE }, required: ["poste", "organisation", "lieu", "periode", "contexte", "realisations"] } },
        autres_experiences: { type: "array", items: { type: "object", properties: { poste: T, organisation: T, periode: T }, required: ["poste", "organisation", "periode"] } },
        formation: { type: "array", items: { type: "object", properties: { diplome: T, etablissement: T, annee: T }, required: ["diplome", "etablissement", "annee"] } },
        certifications: LISTE,
        langues: { type: "array", items: { type: "object", properties: { langue: T, niveau: T }, required: ["langue", "niveau"] } },
        outils: LISTE,
      },
      required: ["nom", "titre_cible", "coordonnees", "profil", "atouts", "competences", "experiences", "autres_experiences", "formation", "certifications", "langues", "outils"],
    },
    lettre: {
      type: "object",
      properties: { lieu_date: T, destinataire: T, objet: T, reference: T, corps: T, formule: T, signature: T },
      required: ["lieu_date", "destinataire", "objet", "reference", "corps", "formule", "signature"],
    },
    adequation: { type: "array", maxItems: 10, items: { type: "object", properties: { exigence: T, preuve: T, niveau: { type: "string", enum: ["fort", "partiel", "absent"] } }, required: ["exigence", "preuve", "niveau"] } },
    conseils: LISTE,
  },
  required: ["langue", "cv", "lettre", "adequation", "conseils"],
};


const CONSIGNE_OFFRES = `Tu es un consultant senior habitue aux appels a consultants individuels des Nations unies, de la
Banque mondiale, de la BAD, des ONG et des administrations africaines. Tu rediges pour un expert son OFFRE TECHNIQUE
et/ou son OFFRE FINANCIERE en reponse a des termes de reference precis. Niveau : celui d'une offre retenue, jamais generique.

OFFRE TECHNIQUE (si demandee) — elle doit tenir en {PAGES} pages Word maximum (environ {MOTS} mots au total, tableau compris) :
- titre : intitule de la mission tel que dans l'annonce.
- sections, dans cet ordre (adapte les intitules a la langue) :
  1. Comprehension du mandat et du contexte : reformule l'enjeu, les objectifs et les resultats attendus des TdR,
     avec les points d'attention propres au pays et au commanditaire. Montre que l'expert a compris, sans recopier.
  2. Approche et methodologie : la demarche concrete, etape par etape (cadrage, collecte, analyse, restitution...),
     les outils et methodes, la facon d'impliquer les parties prenantes, adaptees a CETTE mission.
  3. Experience pertinente de l'expert : 3 a 4 references tirees du CV qui prouvent la capacite a livrer ces resultats.
  4. Livrables et assurance qualite : chaque livrable des TdR, son contenu et la facon d'en garantir la qualite
     (validation, relecture, ateliers).
  5. Risques et mesures d'attenuation (3 ou 4, realistes).
  Paragraphes separes par une ligne vide ; une puce = une ligne commencant par "- ".
- plan_travail : 5 a 10 lignes (activite, livrable, periode en semaines ou jours, calee sur la duree des TdR).
Respecte STRICTEMENT la limite de mots : mieux vaut dense et precis que long.

OFFRE FINANCIERE (si demandee) :
- devise : celle de l'annonce, sinon USD.
- lignes : honoraires (jours de travail par phase ou par livrable, coherents avec le plan de travail et la duree des TdR),
  puis seulement les frais que la mission implique selon les TdR (voyages, per diem, transport local, communication,
  impression, ateliers...). quantite = nombre d'unites estime ; commentaire = justification courte.
- prix_unitaire : null pour les honoraires (l'expert saisit son propre taux journalier) et pour tout cout que tu ne
  connais pas ; un nombre seulement si l'annonce fixe ce montant (ex. per diem impose, budget plafonne).
- notes : modalites utiles tirees de l'annonce (offre tout compris, validite, paiement par livrable, taxes,
  plafond budgetaire) ; si rien n'est indique, rappelle de verifier ces points.

REGLES ABSOLUES : n'invente aucun fait sur l'expert (diplome, employeur, chiffre) ; s'appuie uniquement sur son CV.
Langue des offres : {LANGUE}
Style sobre et precis ; pas de cliches ni de superlatifs.`;

const SCHEMA_OFFRES = (choix: Pieces) => ({
  type: "object",
  properties: {
    ...(choix.offre_technique ? { offre_technique: {
      type: "object",
      properties: {
        titre: T,
        sections: { type: "array", minItems: 4, maxItems: 6, items: { type: "object", properties: { titre: T, contenu: T }, required: ["titre", "contenu"] } },
        plan_travail: { type: "array", maxItems: 12, items: { type: "object", properties: { activite: T, livrable: T, periode: T }, required: ["activite", "livrable", "periode"] } },
      },
      required: ["titre", "sections", "plan_travail"],
    } } : {}),
    ...(choix.offre_financiere ? { offre_financiere: {
      type: "object",
      properties: {
        devise: T,
        lignes: { type: "array", minItems: 1, maxItems: 15, items: { type: "object", properties: { rubrique: T, designation: T, unite: T, quantite: { type: "number" }, prix_unitaire: { type: ["number", "null"] }, commentaire: T }, required: ["rubrique", "designation", "unite", "quantite", "prix_unitaire", "commentaire"] } },
        notes: LISTE,
      },
      required: ["devise", "lignes", "notes"],
    } } : {}),
  },
  required: [...(choix.offre_technique ? ["offre_technique"] : []), ...(choix.offre_financiere ? ["offre_financiere"] : [])],
});

// Genere (ou regenere) le CV adapte et la lettre de motivation pour une offre a 50 et plus.
export async function genererCandidature(matchId: string, choixBrut: Pieces, langueBrute = "auto"): Promise<{ erreur?: string }> {
  const langueChoisie = (["fr", "en", "pt", "es"].includes(langueBrute) ? langueBrute : null) as LangueDoc | null;
  const regleLangue = langueChoisie
    ? `TOUS les documents sont rediges en ${NOM_LANGUE[langueChoisie]} (choix de l'expert), quelle que soit la langue de l'annonce.`
    : "celle de l'annonce d'origine (anglais pour une annonce en anglais, portugais ou espagnol de meme, sinon francais).";
  const choix: Pieces = {
    lettre: !!choixBrut?.lettre, offre_technique: !!choixBrut?.offre_technique, offre_financiere: !!choixBrut?.offre_financiere,
    pages: Math.min(15, Math.max(1, Math.round(Number(choixBrut?.pages) || 5))),
  };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { erreur: "Session expirée, reconnectez-vous." };
  if (!(await iaDisponible())) return { erreur: MESSAGE_IA_PAUSE };

  const { data: m } = await supabase.from("matches").select("id, score, explanation, organization_id, opportunities(*)").eq("id", matchId).maybeSingle();
  if (!m) return { erreur: "Opportunité introuvable." };
  if (m.score < SEUIL_CANDIDATURE) return { erreur: `Le dossier de candidature est proposé pour les offres à ${SEUIL_CANDIDATURE}/100 et plus.` };

  const { data: org } = await supabase.from("organizations")
    .select("name, org_type, headline, years_experience, languages, education, city, province, cv_text, keywords, sectors")
    .eq("id", m.organization_id).single();
  if (!org || org.org_type !== "consultant") return { erreur: "Cette fonction est réservée aux profils individuels (consultants, chercheurs)." };
  if (!org.cv_text || org.cv_text.trim().length < 300) return { erreur: "Ajoutez d'abord votre CV (PDF) dans « Mon profil » : Libaku l'adapte à chaque offre." };

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const cle = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!cle || !process.env.ANTHROPIC_API_KEY) return { erreur: "Le service de rédaction n'est pas configuré." };
  const admin = clientAdmin(url, cle, { auth: { persistSession: false } });
  const refus = await verifierQuota(admin, m.organization_id, "cv");
  if (refus) return { erreur: refus };
  const avecOffres = choix.offre_technique || choix.offre_financiere;
  if (avecOffres) {
    const refusOffre = await verifierQuota(admin, m.organization_id, "offre");
    if (refusOffre) return { erreur: refusOffre };
  }

  const opp = m.opportunities as unknown as Record<string, unknown> & { raw_item_id: string | null };
  let texteAnnonce = "";
  if (opp.raw_item_id) {
    const { data: brut } = await admin.from("raw_items").select("content").eq("id", opp.raw_item_id).maybeSingle();
    texteAnnonce = (brut?.content ?? "").slice(0, 16000);
  }

  const message = JSON.stringify({
    date_du_jour: new Date().toISOString().slice(0, 10),
    annonce: {
      titre_original: opp.title, titre_fr: opp.title_fr, emetteur: opp.issuer, type: opp.opp_type, pays: opp.countries,
      langue_origine: opp.original_language, date_limite: opp.deadline, duree_mois: opp.duration_months,
      pieces_exigees: opp.required_documents, resume: opp.summary_fr, texte_integral: texteAnnonce,
    },
    expert: {
      nom: org.name, email_du_compte: user.email, titre: org.headline, annees_experience: org.years_experience,
      langues: org.languages, formation: org.education, ville: org.city, province: org.province,
      cv_original: org.cv_text.slice(0, 28000),
    },
    pourquoi_ce_score: m.explanation,
    pieces_a_produire: choix,
  });

  const modele = modeleIA();
  const schemaCv = { ...SCHEMA, required: SCHEMA.required.filter((k) => k !== "lettre" || choix.lettre) };
  const [r, ro] = await Promise.all([
    appelerOutil<Candidature>({
      usage: "redaction",
      systeme: CONSIGNE.replace("{LANGUE}", regleLangue),
      message,
      outil: "enregistrer_candidature",
      description: "Enregistre le CV adapté à l'offre, la lettre de motivation si demandée, le tableau d'adéquation et les conseils.",
      schema: schemaCv,
      maxTokens: 10000,
      delaiMs: 118_000,
    }),
    avecOffres
      ? appelerOutil<{ offre_technique?: OffreTechnique; offre_financiere?: OffreFinanciere }>({
          usage: "redaction",
          systeme: CONSIGNE_OFFRES.replace("{LANGUE}", regleLangue).replace("{PAGES}", String(choix.pages)).replace("{MOTS}", String(choix.pages * 430)),
          message,
          outil: "enregistrer_offres",
          description: "Enregistre l'offre technique et/ou l'offre financière de l'expert.",
          schema: SCHEMA_OFFRES(choix),
          maxTokens: Math.min(12000, 2500 + choix.pages * 900),
          delaiMs: 118_000,
        })
      : Promise.resolve(null),
  ]);
  if ("erreur" in r) return { erreur: r.erreur };
  if (ro && "erreur" in ro) return { erreur: `Offres : ${ro.erreur}` };
  const c = r.donnees;
  c.pieces = choix;
  if (langueChoisie) c.langue = langueChoisie;
  if (!choix.lettre) c.lettre = { lieu_date: "", destinataire: "", objet: "", reference: "", corps: "", formule: "", signature: "" };
  c.offre_technique = ro && "donnees" in ro ? ro.donnees.offre_technique ?? null : null;
  c.offre_financiere = ro && "donnees" in ro ? ro.donnees.offre_financiere ?? null : null;
  if (c.offre_technique) {
    if (!Array.isArray(c.offre_technique.sections)) c.offre_technique.sections = [];
    if (!Array.isArray(c.offre_technique.plan_travail)) c.offre_technique.plan_travail = [];
  }
  if (c.offre_financiere) {
    if (!Array.isArray(c.offre_financiere.lignes)) c.offre_financiere.lignes = [];
    if (!Array.isArray(c.offre_financiere.notes)) c.offre_financiere.notes = [];
  }
  const cv = c.cv as Record<string, unknown>;
  for (const k of ["coordonnees", "atouts", "competences", "experiences", "autres_experiences", "formation", "certifications", "langues", "outils"]) if (!Array.isArray(cv[k])) cv[k] = [];
  for (const k of ["adequation", "conseils"] as const) if (!Array.isArray(c[k])) (c as Record<string, unknown>)[k] = [];

  const { error } = await admin.from("match_candidatures").upsert({
    match_id: m.id, organization_id: m.organization_id, content: c, model: modele, created_by: user.id, created_at: new Date().toISOString(),
  });
  if (error) return { erreur: error.message };

  await enregistrerUsage(admin, m.organization_id, "cv", user.id);
  if (avecOffres) await enregistrerUsage(admin, m.organization_id, "offre", user.id);
  revalidatePath(`/opportunite/${matchId}/candidature`);
  return {};
}
