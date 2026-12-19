"use server";

import { revalidatePath } from "next/cache";
import { createClient as clientAdmin } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { enregistrerUsage, verifierQuota } from "@/lib/quota";
import { appelerOutil, iaDisponible, MESSAGE_IA_PAUSE, modeleIA } from "@/lib/ia";
import { SEUIL_CANDIDATURE, type Candidature } from "@/lib/candidature";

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
4. Lettre de motivation (330 a 420 mots, 4 a 5 paragraphes separes par une ligne vide) :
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
- Langue : celle de l'annonce d'origine (langue = "en" pour une annonce en anglais, sinon "fr"). Tout le
  dossier (CV, lettre) est redige dans cette langue ; adequation et conseils restent en francais.
- Bannis les cliches : « dynamique », « passionne », « motive », « rigoureux et organise », « je me permets »,
  « fort de », « n'hesitez pas ». Pas de superlatifs sans preuve.
- Style : precis, sobre, professionnel ; phrases courtes ; dates au format du CV.`;

const T = { type: "string" };
const LISTE = { type: "array", items: T };
const SCHEMA = {
  type: "object",
  properties: {
    langue: { type: "string", enum: ["fr", "en"] },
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

// Genere (ou regenere) le CV adapte et la lettre de motivation pour une offre a 50 et plus.
export async function genererCandidature(matchId: string): Promise<{ erreur?: string }> {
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
  });

  const modele = modeleIA();
  const r = await appelerOutil<Candidature>({
    usage: "redaction",
    systeme: CONSIGNE,
    message,
    outil: "enregistrer_candidature",
    description: "Enregistre le CV adapté à l'offre, la lettre de motivation, le tableau d'adéquation et les conseils.",
    schema: SCHEMA,
    maxTokens: 12000,
    delaiMs: 118_000,
  });
  if ("erreur" in r) return { erreur: r.erreur };
  const c = r.donnees;
  const cv = c.cv as Record<string, unknown>;
  for (const k of ["coordonnees", "atouts", "competences", "experiences", "autres_experiences", "formation", "certifications", "langues", "outils"]) if (!Array.isArray(cv[k])) cv[k] = [];
  for (const k of ["adequation", "conseils"] as const) if (!Array.isArray(c[k])) (c as Record<string, unknown>)[k] = [];

  const { error } = await admin.from("match_candidatures").upsert({
    match_id: m.id, organization_id: m.organization_id, content: c, model: modele, created_by: user.id, created_at: new Date().toISOString(),
  });
  if (error) return { erreur: error.message };

  await enregistrerUsage(admin, m.organization_id, "cv", user.id);
  revalidatePath(`/opportunite/${matchId}/candidature`);
  return {};
}
