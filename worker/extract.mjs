// Etape 2 : l'IA lit chaque page brute et en extrait une fiche structuree.
// Un champ introuvable reste vide : le modele ne doit jamais inventer.
import { pathToFileURL } from "node:url";
import { db } from "./lib/db.mjs";
import { normaliser, sha256 } from "./lib/util.mjs";

const MODELE = process.env.LLM_MODEL ?? "claude-haiku-5-5";
const LOT = Math.max(Number(process.env.EXTRACT_BATCH_SIZE ?? 0), 32);
// Garde-fou de depense IA : nombre maximal de pages lues par l'IA par jour (UTC).
const MAX_PAR_JOUR = Number(process.env.EXTRACT_MAX_PER_DAY ?? 600); // phase pilote : plafond releve
const PARALLELE = Number(process.env.EXTRACT_PARALLEL ?? 4);

const CONSIGNE = `Tu es l'assistant d'extraction de Libaku AI. On te donne le texte d'une page web
qui peut contenir un appel d'offres, une subvention, un appel a l'innovation, une bourse ou un appel de recherche.
Remplis l'outil "enregistrer_fiche" ; signification des champs :
{
  "est_opportunite": boolean,            // false si la page n'est pas une opportunite ouverte
  "famille": "marche" | "subvention" | "innovation" | "bourse" | "recherche",
                                         // bourse : bourse d'etudes, de master, doctorale, postdoctorale, de mobilite, pour des personnes
                                         // recherche : appel a projets ou subvention de recherche, fellowship ou residence de chercheurs
  "type": string|null,                   // AO, RFP, RFQ, AMI, EOI, grant, prix, accelerateur...
  "titre": string,                      // titre d'origine, tel qu'ecrit
  "titre_fr": string,                    // titre en francais (traduit si la page n'est pas en francais)
  "organisme": string|null,
  "pays": string[],                      // codes ISO a 2 lettres, ex. ["CD"]
  "secteurs": string[],                  // en francais, minuscules
  "montant_min": number|null,
  "montant_max": number|null,
  "devise": string|null,                 // USD, EUR, CDF...
  "date_limite": string|null,            // ISO 8601, ex. 2027-01-15T16:00:00+01:00
  "date_publication": string|null,
  "documents_requis": string[],
  "organisations_eligibles": string[],   // ex. ["ONG", "startup", "entreprise"]
  "cofinancement_pct": number|null,
  "duree_mois": number|null,
  "consortium": boolean|null,
  "prise_de_participation": boolean|null, // innovation : true si l'investisseur prend des parts
  "stades_startup": string[],            // idee, prototype, premiers_revenus, croissance
  "anciennete_max_ans": number|null,
  "age_max_fondateurs": number|null,
  "langue_origine": string|null,         // fr, en...
  "resume_fr": string                    // 3 phrases maximum, en francais
}
Le texte peut contenir des pieces jointes apres la mention [PIECE JOINTE] (DAO, termes de reference) :
utilise-les, en particulier pour la date limite, les montants, les criteres et les documents requis.
Le resume_fr et le titre_fr sont toujours en francais, quelle que soit la langue de la page.
Une offre d'emploi salarie n'est pas une opportunite (sauf mission de consultance ou prestation de services).
Une bourse (etudes, master, doctorat, postdoc, mobilite) et un appel de recherche SONT des opportunites :
famille "bourse" ou "recherche", et organisations_eligibles indique le public (ex. ["etudiant", "chercheur", "enseignant"]).
Une page de liste, d'actualite ou d'accueil sans appel precis n'est pas une opportunite.
Regle absolue : si une information n'est pas ecrite dans la page, mets null ou [] ; n'invente rien.`;

const S = { type: "string" };
const SN = { type: ["string", "null"] };
const NN = { type: ["number", "null"] };
const BN = { type: ["boolean", "null"] };
const L = { type: "array", items: { type: "string" } };
const SCHEMA_FICHE = {
  type: "object",
  properties: {
    est_opportunite: { type: "boolean" },
    famille: { type: "string", enum: ["marche", "subvention", "innovation", "bourse", "recherche"] },
    type: SN, titre: S, titre_fr: S, organisme: SN, pays: L, secteurs: L,
    montant_min: NN, montant_max: NN, devise: SN, date_limite: SN, date_publication: SN,
    documents_requis: L, organisations_eligibles: L, cofinancement_pct: NN, duree_mois: NN,
    consortium: BN, prise_de_participation: BN, stades_startup: L, anciennete_max_ans: NN,
    age_max_fondateurs: NN, langue_origine: SN, resume_fr: S,
  },
  required: ["est_opportunite", "famille", "titre", "titre_fr", "resume_fr"],
};

// Sortie structuree imposee (outil obligatoire) : la fiche arrive toujours en JSON valide.
async function appelerModele(texte) {
  const reponse = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: MODELE,
      max_tokens: 3000,
      system: CONSIGNE,
      tools: [{ name: "enregistrer_fiche", description: "Enregistre la fiche structuree de la page.", input_schema: SCHEMA_FICHE }],
      tool_choice: { type: "tool", name: "enregistrer_fiche" },
      messages: [{ role: "user", content: texte.slice(0, 32_000) }],
    }),
    signal: AbortSignal.timeout(90_000),
  });
  if (!reponse.ok) throw new Error(`API ${reponse.status} : ${(await reponse.text()).slice(0, 300)}`);
  const corps = await reponse.json();
  // Journal de consommation (tokens reels) pour le suivi des credits dans l'administration.
  await db.from("ai_usage").insert({
    kind: "extraction", model: MODELE,
    input_tokens: corps.usage?.input_tokens ?? 0, output_tokens: corps.usage?.output_tokens ?? 0,
  }).then(() => {}, () => {});
  const bloc = (corps.content ?? []).find((c) => c.type === "tool_use");
  if (!bloc?.input) throw new Error(`sortie structuree absente (stop_reason=${corps.stop_reason})`);
  if (corps.stop_reason === "max_tokens") throw new Error("reponse tronquee");
  return bloc.input;
}

// Public vise par l'annonce : organisations (firmes, cabinets), consultants individuels, ou les deux.
export function classerAudience(titre, typeAnnonce, parDefaut) {
  const t = `${titre ?? ""} ${typeAnnonce ?? ""}`;
  if (/(firme|cabinet|bureau d.?[ée]tudes|consulting firm|soci[ée]t[ée]|entreprise)/i.test(t)) return "organisation";
  if (/(consultant[e]?s? +(individuel|national|nationale|international|internationale|ind[ée]pendant)|individual consultant|consultance individuelle|expert[e]? +(individuel|national|international))/i.test(t)) return "consultant";
  if (parDefaut) return parDefaut;
  if (/(consultant|consultance|consultancy|expert)/i.test(t)) return "tous";
  return "organisation";
}

const enDate = (v) => {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

export async function extraireLot({ jusqua = Infinity } = {}) {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY manquante");
  // Interrupteur de l'Administration : IA en pause -> aucune lecture, les pages restent en attente.
  const { data: reglage } = await db.from("app_settings").select("value").eq("key", "ia").maybeSingle();
  if (reglage?.value?.actif === false) { console.log("IA en pause (Administration) : extraction reportee"); return 0; }

  const minuit = new Date(); minuit.setUTCHours(0, 0, 0, 0);
  const { count: dejaLues } = await db.from("raw_items").select("id", { count: "exact", head: true }).gte("processed_at", minuit.toISOString());
  const reste = Math.max(0, MAX_PAR_JOUR - (dejaLues ?? 0));
  if (reste === 0) { console.log("Plafond quotidien d'extraction atteint"); return 0; }

  const { data: pages, error } = await db
    .from("raw_items")
    .select("id, source_id, url, content")
    .is("processed_at", null)
    .order("collected_at", { ascending: true })
    .limit(Math.min(LOT, reste));
  if (error) throw error;

  // Public par defaut de certaines sources (ex. ReliefWeb consultance -> consultants individuels).
  const { data: srcs } = await db.from("sources").select("id, config");
  const audienceSources = new Map((srcs ?? []).filter((x) => x.config?.audience).map((x) => [x.id, x.config.audience]));
  let creees = 0;
  const file = [...pages];
  // Compte IA refuse (cle invalide, compte suspendu) : on s'arrete et on laisse les pages en attente.
  let iaRefusee = false;
  const traiter = async (page) => {
    try {
    const f = await appelerModele(page.content ?? "");
    if (f.est_opportunite && f.titre) {
      const deadline = enDate(f.date_limite);
      const empreinte = sha256(
        `${normaliser(f.organisme ?? "")}|${normaliser(f.titre)}|${deadline?.slice(0, 10) ?? ""}`
      );
      const famille = ["marche", "subvention", "innovation", "bourse", "recherche"].includes(f.famille)
        ? f.famille
        : "marche";
      const fiche = {
          source_id: page.source_id,
          raw_item_id: page.id,
          family: famille,
          opp_type: f.type,
          title: f.titre,
          title_fr: f.titre_fr || null,
          audience: classerAudience(f.titre_fr || f.titre, f.type, audienceSources.get(page.source_id)),
          attachments_read: ((page.content ?? "").match(/\[PIECE JOINTE/g) ?? []).length,
          issuer: f.organisme,
          countries: f.pays ?? [],
          sectors: f.secteurs ?? [],
          amount_min: f.montant_min,
          amount_max: f.montant_max,
          currency: f.devise,
          amount_usd: f.devise === "USD" ? f.montant_max ?? f.montant_min : null,
          deadline,
          published_at: enDate(f.date_publication),
          required_documents: f.documents_requis ?? [],
          eligible_org_types: f.organisations_eligibles ?? [],
          cofinancing_pct: f.cofinancement_pct,
          duration_months: f.duree_mois,
          is_consortium: f.consortium,
          is_dilutive: f.prise_de_participation,
          startup_stages: f.stades_startup ?? [],
          max_company_age_years: f.anciennete_max_ans,
          max_founder_age: f.age_max_fondateurs,
          original_language: f.langue_origine,
          summary_fr: f.resume_fr,
          url: page.url,
          fingerprint: empreinte,
          status: deadline && new Date(deadline) < new Date() ? "clos" : "ouvert",
      };
      // Famille corrigee : une consultance, une evaluation de programme ou un avis aux cabinets est un marche,
      // meme si le sujet est « recherche » ; un appel a propositions de recherche reste en recherche.
      const typeTitre = `${f.type ?? ""} ${f.titre_fr ?? ""} ${f.titre ?? ""}`;
      if (["recherche", "bourse"].includes(fiche.family) && /(consultan|appel d.offres|\bEOI\b|\bREOI\b|\bRFEI\b|\bRFQ\b|\bRFP\b|request for|manifestation d.int|termes de r|cabinet)/i.test(typeTitre) && !/appel (a|à) propositions/i.test(f.type ?? "")) fiche.family = "marche";
      // Meme annonce relue (ex. avec ses pieces jointes) : on met a jour la fiche existante.
      let { data: existante } = await db.from("opportunities").select("id").eq("url", page.url).limit(1).maybeSingle();
      // Meme annonce publiee ailleurs avec une date differente ou manquante : meme titre, meme emetteur -> une seule fiche.
      if (!existante && (f.titre_fr || f.titre)) {
        const { data: memes } = await db.from("opportunities").select("id, title, title_fr, issuer").eq("status", "ouvert")
          .ilike("title_fr", (f.titre_fr || f.titre).replace(/[%_]/g, " ").slice(0, 200)).limit(5);
        existante = (memes ?? []).find((x) => normaliser(x.issuer ?? "") === normaliser(f.organisme ?? "") || !x.issuer || !f.organisme) ?? null;
        if (existante && !deadline) delete fiche.deadline;
      }
      const { error: e } = existante
        ? await db.from("opportunities").update({ ...fiche, fingerprint: undefined }).eq("id", existante.id)
        // Meme empreinte = meme annonce vue sur un autre site : on ne la duplique pas.
        : await db.from("opportunities").upsert(fiche, { onConflict: "fingerprint", ignoreDuplicates: true });
      if (e) throw e;
      creees++;
    }
    await db
      .from("raw_items")
      .update({ processed_at: new Date().toISOString(), process_error: null })
      .eq("id", page.id);
  } catch (e) {
    if (/^API 40[13]\b/.test(String(e.message))) {
      iaRefusee = true;
      console.error(`IA refusee (${String(e.message).slice(0, 80)}) : pages laissees en attente`);
      return;
    }
    console.error(`Extraction echouee pour ${page.url} : ${e.message}`);
    await db
      .from("raw_items")
      // Marquee comme traitee pour ne pas repayer l'IA en boucle ; l'erreur reste visible.
      .update({ processed_at: new Date().toISOString(), process_error: String(e.message).slice(0, 500) })
      .eq("id", page.id);
  }
  };
  // Une lecture IA prend 5 a 15 s : on n'en lance plus une fois le budget presque ecoule.
  const travailleur = async () => {
    while (!iaRefusee && file.length && Date.now() < jusqua - 15_000) await traiter(file.shift());
  };
  await Promise.all(Array.from({ length: PARALLELE }, travailleur));
  return creees;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  extraireLot()
    .then((n) => console.log(`Extraction terminee (${n} opportunites).`))
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
