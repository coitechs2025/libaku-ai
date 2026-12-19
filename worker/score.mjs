import { createHash } from "node:crypto";
// Etape 3 : score 0-100 de chaque opportunite ouverte pour chaque organisation.
//
// Methode (documentee pour les clients sur /methode-score) :
//  1. Pertinence thematique (0-45) : similarite cosinus TF-IDF entre le profil de l'organisation
//     (mots-cles, secteurs, technologies, presentation) et le texte de l'annonce, plus un bonus
//     pour les mots-cles exacts (expressions de plusieurs mots comprises).
//  2. Experience prouvee (0-25) : similarite TF-IDF entre l'annonce et chaque reference realisee
//     (on retient la meilleure, et on compte celles qui depassent le seuil).
//  3. Eligibilite (0-20) : pays, type d'organisation, pieces administratives. Une information
//     absente de l'annonce rapporte la moitie des points seulement ; une incompatibilite plafonne le score.
//  4. Faisabilite (0-10) : delai restant et adequation du montant.
// Les informations inconnues ne donnent jamais le maximum : le score reflete ce qui est prouve.
import { pathToFileURL } from "node:url";
import { db } from "./lib/db.mjs";
import { normaliser } from "./lib/util.mjs";
import { verifierMetiers } from "./metier.mjs";

const PIECES_LEGALES = {
  rccm: ["rccm", "registre de commerce", "registre du commerce"],
  id_nat: ["id nat", "identification nationale"],
  cnss: ["cnss"],
  inpp: ["inpp"],
  onem: ["onem"],
  arsp: ["arsp", "sous-traitance", "sous traitance"],
  attestation_fiscale: ["attestation fiscale", "quitus fiscal"],
};

const VIDES = new Set((
  "les des une un le la du de et en au aux pour par sur dans avec sans sous entre leur leurs ses son sa ce cette ces qui que "
  + "quoi dont est sont etre ete avoir ont plus moins tres tout tous toute toutes autre autres ainsi afin dans lors notamment "
  + "the and for with from that this are was were have has will your our their into about over under within such other "
  + "appel appels offre offres avis projet projets programme programmes service services mission missions dossier "
  + "candidature candidatures date limite republique democratique congo rdc kinshasa province ville pays national nationale "
  + "call calls notice tender tenders project projects program programme application applications deadline").split(" "));

// Racinisation legere (pluriels et terminaisons courantes) pour rapprocher « cartographie/cartographique ».
const racine = (m) => m
  .replace(/(ements|ement|ations|ation|ions|ion|iques|ique|ites|ite|eurs|eur|aux|ies|es|s)$/, "")
  .slice(0, 9);

function jetons(texte) {
  return normaliser(texte ?? "")
    .split(/[^a-z0-9]+/)
    .filter((m) => m.length > 2 && !VIDES.has(m) && !/^\d+$/.test(m))
    .map(racine)
    .filter((m) => m.length > 2);
}

// Mot lisible correspondant a une racine (pour les explications).
function vocabulaire(texte) {
  const voc = new Map();
  for (const m of normaliser(texte ?? "").split(/[^a-z0-9]+/)) {
    if (m.length <= 2 || VIDES.has(m)) continue;
    const r = racine(m);
    if (!voc.has(r) || m.length < voc.get(r).length) voc.set(r, m);
  }
  return voc;
}

function vecteur(liste, idf) {
  const tf = new Map();
  for (const t of liste) tf.set(t, (tf.get(t) ?? 0) + 1);
  const v = new Map();
  let norme = 0;
  for (const [t, n] of tf) {
    const poids = (1 + Math.log(n)) * (idf.get(t) ?? idf.get("__defaut"));
    v.set(t, poids);
    norme += poids * poids;
  }
  return { v, norme: Math.sqrt(norme) || 1 };
}

function cosinus(a, b) {
  let s = 0;
  const [petit, grand] = a.v.size < b.v.size ? [a, b] : [b, a];
  for (const [t, p] of petit.v) { const q = grand.v.get(t); if (q) s += p * q; }
  return s / (a.norme * b.norme);
}

// Contributions des termes communs (pour expliquer le score).
function termesCommuns(a, b, n = 4) {
  const c = [];
  for (const [t, p] of a.v) { const q = b.v.get(t); if (q) c.push([t, p * q]); }
  return c.sort((x, y) => y[1] - x[1]).slice(0, n).map(([t]) => t);
}

const sature = (x, echelle) => 1 - Math.exp(-x / echelle);

function texteOpportunite(o) {
  const titre = o.title_fr ?? o.title ?? "";
  const tdr = o.tdr_summary ? JSON.stringify(o.tdr_summary) : "";
  return `${titre} ${titre} ${o.summary_fr ?? ""} ${(o.sectors ?? []).join(" ")} ${o.opp_type ?? ""} ${tdr}`;
}

function texteProfil(org) {
  const mc = (org.keywords ?? []).join(" ");
  // Consultant : son CV complet (titre, formation, experiences) compte aussi dans la comparaison.
  const cv = org.org_type === "consultant" // tout profil individuel (consultant, enseignant-chercheur, etudiant)
    ? ` ${org.headline ?? ""} ${org.headline ?? ""} ${(org.education ?? []).join(" ")} ${(org.cv_text ?? "").slice(0, 20_000)}`
    : "";
  return `${mc} ${mc} ${(org.sectors ?? []).join(" ")} ${(org.technologies ?? []).join(" ")} ${org.description ?? ""}${cv}`;
}

// Noms sous lesquels les annonces designent chaque type d'organisation (texte normalise, sans accents).
const TYPES_ORG = {
  entreprise: ["entreprise", "societe", "firme", "pme", "sarl", "company", "business", "prestataire", "fournisseur", "bureau d", "cabinet", "consortium", "groupement", "secteur prive", "private"],
  cabinet: ["cabinet", "firme", "bureau d", "societe de conseil", "consult", "entreprise", "societe", "prestataire", "equipe de consultants", "consortium", "groupement", "company"],
  startup: ["startup", "start-up", "start up", "entreprise", "pme", "jeune entreprise", "entrepreneur", "societe", "firme", "prestataire", "innovat", "company", "business"],
  ong: ["ong", "ngo", "asbl", "association", "but non lucratif", "non lucratif", "nonprofit", "non-profit", "societe civile", "osc", "fondation", "communautaire", "civil society"],
  universite: ["universite", "university", "institut", "recherche", "research", "academi", "ecole", "centre", "formation", "enseignement superieur"],
};

const INDIVIDUS = {
  consultant: ["consultant", "expert", "individu", "particulier", "freelance", "independant"],
  enseignant_chercheur: ["chercheur", "researcher", "enseignant", "professeur", "academi", "scientifique", "scientist", "postdoc", "doctor", "phd", "individu", "faculty", "lecturer"],
  etudiant: ["etudiant", "student", "doctorant", "master", "licence", "jeune", "youth", "graduate", "phd", "individu", "candidat"],
};

// Offre d'emploi salarie (poste a pourvoir) : Libaku propose des missions, pas des emplois.
const TYPE_EMPLOI = /(emploi|vacance|job|staff|poste)/;
const TITRE_POSTE = /^(offre )?(assistant|assistante|responsable|charge|chargee|officer|manager|coordinat\w*|directeur|directrice|secretaire|comptable|chauffeur|agent|technicien|stagiaire|intern|programme officer|program officer)\b/;
const MOT_MISSION = /(consult|expert|mission|etude|evaluation|audit|termes de reference|tdr|prestation|recrutement d'un consultant|cabinet|firme)/;
export function estEmploi(o) {
  const type = normaliser(o.opp_type ?? "");
  const titre = normaliser(o.title_fr ?? o.title ?? "");
  if (TYPE_EMPLOI.test(type) && !/poste de consultance/.test(type)) return true;
  if (/(job|poste de|programme officer|program officer|vacance de poste)/.test(titre) && !/recrutement d.un consultant/.test(titre)) return true;
  return TITRE_POSTE.test(titre) && !MOT_MISSION.test(titre);
}

// Annonce reservee a une societe ou a une nationalite precise : pas pour un particulier.
function horsParticulier(org, o) {
  const t = normaliser(`${o.title_fr ?? o.title ?? ""} ${o.opp_type ?? ""}`);
  if (/(cabinet|firme|bureau d.etudes|societe de conseil|consortium)/.test(t) && !/consultant individuel/.test(t)) return true;
  if (/(ressortissants?|nationaux|nationals?) .{0,30}(uniquement|seulement|only)/.test(t)) return true;
  if (/(premier cycle|undergraduate|licence|stage|internship|stagiaire)/.test(t) && org.profil_individuel !== "etudiant") return true;
  return false;
}

// Public vise selon le profil : chaque profil individuel choisit ce qu'il recoit (missions, recherche, bourses).
export function estVisee(org, o) {
  const fam = o.family ?? "marche";
  const aud = o.audience ?? "organisation";
  if (estEmploi(o)) return false;
  if (org.org_type === "consultant") {
    if (horsParticulier(org, o)) return false;
    const interets = (org.interets ?? []).length ? org.interets : ["missions"];
    if (fam === "bourse") return interets.includes("bourses");
    if (fam === "recherche") return interets.includes("recherche");
    if (!interets.includes("missions") || aud === "organisation") return false;
    // Pays choisis par l'expert : une mission ailleurs n'est pas proposee, sauf si elle se fait a distance.
    const choisis = (org.countries ?? []).map((c) => String(c).toUpperCase());
    const paysOffre = (o.countries ?? []).map((c) => String(c).toUpperCase());
    if (choisis.length && paysOffre.length && !paysOffre.some((p) => choisis.includes(p))
      && !/(a distance|distanciel|teletravail|remote|home[- ]based|virtuel)/.test(normaliser(`${o.title_fr ?? ""} ${o.title ?? ""} ${o.summary_fr ?? ""}`))) return false;
    return true;
  }
  if (fam === "bourse") return false;
  if (fam === "recherche") return ["universite", "ong"].includes(org.org_type ?? "");
  return aud !== "consultant";
}

// Mots trop generaux pour prouver un metier : ils ne comptent pas comme « mot-cle trouve ».
const GENERIQUES = new Set(["formation", "formations", "etude", "etudes", "evaluation", "evaluations", "gestion", "appui", "projet", "projets",
  "developpement", "renforcement", "capacites", "programme", "programmes", "consultant", "consultance", "expert", "expertise", "mission",
  "analyse", "suivi", "recherche", "assistance", "conseil", "accompagnement", "management", "coordination", "communication", "training",
  "research", "project", "development", "support", "services", "service", "education", "sante", "jeunesse", "femmes", "genre"]);

function scorer(org, opp, ctx) {
  const raisons = [];
  const plafonds = [];

  // 1. Pertinence thematique (0-45)
  const cos = cosinus(ctx.vProfil, ctx.vOpp);
  const texteOpp = ` ${normaliser(texteOpportunite(opp))} `;
  const exacts = [...new Set((org.keywords ?? []).map(normaliser).filter((k) => k.length > 2 && !GENERIQUES.has(k) && texteOpp.includes(` ${k}`)))];
  // Seuil de bruit : sous 0,035 de similarite, deux textes francais n'ont en pratique rien en commun.
  const pertinence = Math.round(37 * sature(Math.max(0, cos - 0.035), 0.05) + Math.min(8, exacts.length * 3));
  const communs = termesCommuns(ctx.vProfil, ctx.vOpp);
  if (exacts.length) raisons.push(`mots-clés trouvés : ${exacts.slice(0, 3).join(", ")}`);
  else if (communs.length && cos > 0.04) raisons.push(`thèmes communs : ${communs.slice(0, 3).map((t) => ctx.voc.get(t) ?? t).join(", ")}`);
  else raisons.push("peu de lien avec votre profil");

  // 2. Experience prouvee (0-25)
  let meilleure = 0, titreMeilleure = "", proches = 0;
  for (const r of ctx.vRefs) {
    const c = cosinus(r.vec, ctx.vOpp);
    if (c > meilleure) { meilleure = c; titreMeilleure = r.titre; }
    if (c >= 0.08) proches++;
  }
  // Une experience ne compte que si l'annonce touche aussi le metier de l'organisation.
  const lien = Math.min(1, pertinence / 25);
  const experience = Math.round((20 * sature(meilleure, 0.1) + Math.min(5, Math.max(0, proches - 1) * 2.5)) * lien);
  if (meilleure >= 0.08) raisons.push(`expérience proche : « ${titreMeilleure.slice(0, 60)} »${proches > 1 ? ` (+${proches - 1})` : ""}`);
  else if (ctx.vRefs.length === 0) raisons.push("aucune référence au profil");

  // 3. Eligibilite (0-20)
  let eligibilite = 0;
  const pays = opp.countries ?? [];
  if (!pays.length) eligibilite += 4;
  else if (pays.some((p) => (org.countries ?? []).includes(p))) eligibilite += 8;
  // Bourses et recherche : le pays indique souvent le lieu d'etudes ou le bailleur, pas une restriction.
  else if (opp.family === "bourse" || opp.family === "recherche") eligibilite += 4;
  else { raisons.push("pays non couvert"); plafonds.push(35); }

  const types = (opp.eligible_org_types ?? []).map(normaliser);
  const typeOrg = normaliser(org.org_type ?? "");
  // Profils individuels : reconnus sous plusieurs noms dans les annonces.
  const motsType = org.org_type === "consultant" ? INDIVIDUS[org.profil_individuel ?? "consultant"] ?? INDIVIDUS.consultant : TYPES_ORG[org.org_type ?? ""] ?? [];
  if (!types.length) eligibilite += 3;
  else if (typeOrg && types.some((t) => t.includes(typeOrg) || typeOrg.includes(t) || motsType.some((m) => t.includes(m)))) eligibilite += 6;
  else { raisons.push("type d'organisation non visé"); plafonds.push(40); }

  const exigees = normaliser((opp.required_documents ?? []).join(" "));
  const demandees = Object.entries(PIECES_LEGALES).filter(([, mots]) => mots.some((m) => exigees.includes(m))).map(([t]) => t);
  const manquantes = demandees.filter((t) => !ctx.piecesValides.has(t)).map((t) => t.toUpperCase().replace("_", " "));
  if (!demandees.length) eligibilite += 3;
  else eligibilite += Math.round(6 * (1 - manquantes.length / demandees.length));
  if (manquantes.length) raisons.push(`pièce${manquantes.length > 1 ? "s" : ""} à fournir : ${manquantes.join(", ")}`);

  if (opp.family === "innovation") {
    if (opp.max_company_age_years && org.created_year && new Date().getFullYear() - org.created_year > opp.max_company_age_years) {
      raisons.push("organisation trop ancienne pour cet appel"); plafonds.push(30);
    }
    if ((opp.startup_stages ?? []).length && org.org_type !== "startup") plafonds.push(45);
  }

  // 4. Faisabilite (0-10)
  let faisabilite = 0;
  if (opp.deadline) {
    const jours = (new Date(opp.deadline).getTime() - Date.now()) / 86_400_000;
    if (jours >= 14) faisabilite += 6;
    else if (jours >= 7) faisabilite += 4;
    else if (jours >= 2) { faisabilite += 1; raisons.push("délai très court"); }
  } else faisabilite += 3;
  if (opp.amount_usd && (org.amount_min_usd || org.amount_max_usd)) {
    const dansFourchette = (!org.amount_min_usd || opp.amount_usd >= org.amount_min_usd) && (!org.amount_max_usd || opp.amount_usd <= org.amount_max_usd);
    faisabilite += dansFourchette ? 4 : 0;
    if (!dansFourchette) raisons.push("montant hors de votre fourchette");
  } else faisabilite += 2;

  let score = pertinence + experience + eligibilite + faisabilite;
  if (plafonds.length) score = Math.min(score, ...plafonds);
  score = Math.max(0, Math.min(100, Math.round(score)));

  return {
    score,
    explication: raisons.join(" ; "),
    manquantes,
    details: { methode: "tfidf-v2", pertinence, experience, eligibilite, faisabilite, similarite: Number(cos.toFixed(3)) },
  };
}

// IDF calcule sur l'ensemble des annonces ouvertes : un mot rare pese plus qu'un mot banal.
function calculerIdf(opps) {
  const df = new Map();
  for (const o of opps) for (const t of new Set(jetons(texteOpportunite(o)))) df.set(t, (df.get(t) ?? 0) + 1);
  const N = Math.max(1, opps.length);
  const idf = new Map();
  for (const [t, n] of df) idf.set(t, Math.log((N + 1) / (n + 1)) + 1);
  idf.set("__defaut", Math.log(N + 1) + 1); // terme absent du corpus : rare par definition
  return idf;
}

// --- Stabilite du score ---------------------------------------------------------------
// Un score ne change que si l'information change : le profil (ou ses references, pieces, CV),
// l'annonce elle-meme, ou le palier de delai (plus de 14 jours, 7 a 14, 2 a 7, moins de 2).
// L'arrivee de nouvelles annonces dans le corpus ne modifie plus les scores deja calcules.
const empreinte = (x) => createHash("sha1").update(JSON.stringify(x)).digest("hex").slice(0, 16);
const CHAMPS_ORG = ["org_type", "profil_individuel", "interets", "description", "sectors", "keywords", "countries", "technologies",
  "amount_min_usd", "amount_max_usd", "startup_stage", "created_year", "employees_range", "women_led", "founders_under_35",
  "headline", "education", "years_experience", "languages", "cv_text"];
const VERSION_SCORE = "v3"; // a changer quand la methode de calcul evolue : tout est alors recalcule une fois
function empreinteOrg(org, pieces, refs) {
  return empreinte([VERSION_SCORE, CHAMPS_ORG.map((c) => org[c] ?? null), pieces, refs.map((r) => [r.title, r.description, r.sectors])]);
}
function palierDelai(deadline) {
  if (!deadline) return "sans";
  const jours = (new Date(deadline).getTime() - Date.now()) / 86_400_000;
  return jours >= 14 ? "14+" : jours >= 7 ? "7-14" : jours >= 2 ? "2-7" : "<2";
}
const CHAMPS_OPP = ["title", "title_fr", "deadline", "amount_usd", "countries", "sectors", "eligible_org_types", "family", "audience",
  "status", "required_documents", "max_company_age_years", "startup_stages", "women_led_only"];
function empreinteOpp(opp) {
  return empreinte([CHAMPS_OPP.map((c) => opp[c] ?? null), palierDelai(opp.deadline)]);
}

async function chargerContexteOrg(org, idf) {
  const [{ data: legal }, { data: refs }] = await Promise.all([
    db.from("legal_info").select("doc_type, expires_at").eq("organization_id", org.id),
    db.from("org_experiences").select("title, description, sectors").eq("organization_id", org.id),
  ]);
  const piecesValides = new Set((legal ?? []).filter((l) => !l.expires_at || new Date(l.expires_at) > new Date()).map((l) => l.doc_type));
  return {
    empreinte: empreinteOrg(org, [...piecesValides].sort(), refs ?? []),
    piecesValides,
    vProfil: vecteur(jetons(texteProfil(org)), idf),
    voc: vocabulaire(texteProfil(org)),
    vRefs: [
      ...(refs ?? []).map((r) => ({ titre: r.title, vec: vecteur(jetons(`${r.title} ${r.title} ${r.description ?? ""} ${(r.sectors ?? []).join(" ")}`), idf) })),
      // Consultant : son CV tient lieu de liste de references.
      ...(org.org_type === "consultant" && org.cv_text ? [{ titre: "votre CV", vec: vecteur(jetons(org.cv_text.slice(0, 20_000)), idf) }] : []),
    ],
  };
}

async function scorerOrgs(orgs, opps, { jusqua = Infinity, maxAppels = 6 } = {}) {
  const idf = calculerIdf(opps);
  const vOpps = opps.map((o) => vecteur(jetons(texteOpportunite(o)), idf));
  let n = 0;
  for (const org of orgs) {
    const ctx = await chargerContexteOrg(org, idf);
    const vise = (o) => estVisee(org, o);
    // Scores deja calcules : conserves tant que ni le profil ni l'annonce n'ont change.
    const existants = new Map();
    for (let p = 0; ; p += 1000) {
      const { data } = await db.from("matches").select("opportunity_id, score, score_details").eq("organization_id", org.id).range(p, p + 999);
      (data ?? []).forEach((m) => existants.set(m.opportunity_id, m));
      if (!data || data.length < 1000) break;
    }
    const gardees = new Set();
    const lignes = [];
    opps.forEach((opp, i) => {
      if (!vise(opp)) return;
      const cle = `${ctx.empreinte}:${empreinteOpp(opp)}`;
      const ancien = existants.get(opp.id);
      if (ancien && ancien.score_details?.empreinte === cle) {
        if ((ancien.score_details?.lexical ?? ancien.score) >= 25) gardees.add(opp.id); // inchange : on ne touche a rien
        return;
      }
      const r = scorer(org, opp, { ...ctx, vOpp: vOpps[i] });
      if (r.score < 25) return; // sous 25, l'annonce n'est pas proposee
      gardees.add(opp.id);
      lignes.push({
        organization_id: org.id,
        opportunity_id: opp.id,
        score: r.score,
        explanation: r.explication,
        missing_documents: r.manquantes,
        score_details: { ...r.details, empreinte: cle, lexical: r.score },
      });
    });

    // Mise a jour du score sans ecraser le statut, le favori ni l'avis du client.
    for (let i = 0; i < lignes.length; i += 200) {
      const { error } = await db.from("matches").upsert(lignes.slice(i, i + 200), { onConflict: "organization_id,opportunity_id" });
      if (error) throw error;
    }
    // Les anciennes correspondances devenues trop faibles disparaissent (sauf si le client les suit).
    const aRetirer = opps.filter((o) => !gardees.has(o.id)).map((o) => o.id);
    for (let i = 0; i < aRetirer.length; i += 200) {
      await db.from("matches").delete().eq("organization_id", org.id).eq("status", "a_etudier").eq("is_favorite", false)
        .in("opportunity_id", aRetirer.slice(i, i + 200));
    }
    // Essai gratuit : la premiere collecte qui trouve des opportunites fixe la fin de l'essai.
    if (gardees.size && !org.billing_exempt && !org.trial_ends_at) {
      await db.from("organizations").update({ trial_ends_at: new Date().toISOString() }).eq("id", org.id).is("trial_ends_at", null);
    }
    n += gardees.size;
  }
  // Profils individuels : un recruteur IA verifie que le metier correspond vraiment (pas seulement un mot commun).
  try {
    await verifierMetiers(orgs, new Map(opps.map((o) => [o.id, o])), { jusqua, maxAppels });
  } catch (e) {
    console.error("[metier]", e.message);
  }
  return n;
}

async function opportunitesOuvertes() {
  const { data, error } = await db.from("opportunities").select("*").eq("status", "ouvert");
  if (error) throw error;
  return data ?? [];
}

export async function scorerTout({ jusqua = Infinity, maxAppels = 6 } = {}) {
  // Les annonces dont la date limite est passee sont closes : elles ne sont plus proposees.
  await db.from("opportunities").update({ status: "clos" }).eq("status", "ouvert").lt("deadline", new Date().toISOString());
  const { data: orgs, error } = await db.from("organizations").select("*");
  if (error) throw error;
  return scorerOrgs(orgs ?? [], await opportunitesOuvertes(), { jusqua, maxAppels });
}

// Premiere collecte d'une organisation qui vient de s'inscrire (appelee a la fin du parcours).
export async function scorerOrganisation(orgId, { jusqua = Date.now() + 90_000, maxAppels = 6 } = {}) {
  const { data: org, error } = await db.from("organizations").select("*").eq("id", orgId).single();
  if (error) throw error;
  return scorerOrgs([org], await opportunitesOuvertes(), { jusqua, maxAppels });
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  scorerTout()
    .then((n) => console.log(`Score termine (${n} correspondances).`))
    .catch((e) => { console.error(e); process.exit(1); });
}
