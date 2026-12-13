// Etape 3 : calculer un score 0-100 de chaque opportunite ouverte pour chaque entreprise.
// MVP : score par regles, explicable. La similarite semantique (embeddings) viendra ensuite.
import { pathToFileURL } from "node:url";
import { db } from "./lib/db.mjs";
import { normaliser } from "./lib/util.mjs";

const PIECES_LEGALES = {
  rccm: ["rccm", "registre de commerce"],
  id_nat: ["id nat", "identification nationale"],
  nif: ["nif", "numero impot", "numero d impot"],
  cnss: ["cnss"],
  attestation_fiscale: ["attestation fiscale", "quitus fiscal"],
};

function scorer(org, opp, piecesValides) {
  const raisons = [];
  const texte = normaliser(`${opp.title} ${opp.summary_fr ?? ""} ${(opp.sectors ?? []).join(" ")}`);

  // 1. Mots-cles et secteurs (jusqu'a 45 points)
  const termes = [...(org.keywords ?? []), ...(org.sectors ?? [])].map(normaliser).filter(Boolean);
  const trouves = [...new Set(termes.filter((t) => texte.includes(t)))];
  const pertinence = Math.min(45, trouves.length * 15);
  if (trouves.length) raisons.push(`correspond à « ${trouves.slice(0, 3).join(", ")} »`);

  // 2. Eligibilite (jusqu'a 35 points ; 40 % du poids pour les subventions et l'innovation)
  let eligibilite = 0;
  const pays = opp.countries ?? [];
  if (!pays.length || pays.some((p) => (org.countries ?? []).includes(p))) {
    eligibilite += 20;
  } else {
    raisons.push("pays non couvert");
  }
  const types = (opp.eligible_org_types ?? []).map(normaliser);
  if (!types.length || types.some((t) => t.includes(normaliser(org.org_type ?? "")))) {
    eligibilite += 15;
  } else {
    raisons.push("type d'organisation à vérifier");
  }
  if (opp.family === "innovation") {
    if (org.org_type !== "startup") eligibilite -= 15;
    if (opp.max_company_age_years && org.created_year &&
        new Date().getFullYear() - org.created_year > opp.max_company_age_years) {
      eligibilite -= 20;
      raisons.push("entreprise trop ancienne pour cet appel");
    }
  }

  // 3. Montant et delai (jusqu'a 20 points)
  let pratique = 10;
  if (opp.amount_usd && org.amount_min_usd && opp.amount_usd < org.amount_min_usd) pratique -= 10;
  if (opp.amount_usd && org.amount_max_usd && opp.amount_usd > org.amount_max_usd) pratique -= 5;
  if (opp.deadline) {
    const jours = (new Date(opp.deadline).getTime() - Date.now()) / 86_400_000;
    if (jours >= 7) pratique += 10;
    else if (jours >= 2) raisons.push("délai très court");
  } else {
    pratique += 5;
  }

  // Pieces exigees que l'entreprise n'a pas (ou expirees) dans son registre legal
  const exigees = normaliser((opp.required_documents ?? []).join(" "));
  const manquantes = Object.entries(PIECES_LEGALES)
    .filter(([type, mots]) => mots.some((m) => exigees.includes(m)) && !piecesValides.has(type))
    .map(([type]) => type.toUpperCase().replace("_", " "));

  const score = Math.max(0, Math.min(100, pertinence + eligibilite + pratique));
  const explication = raisons.length
    ? raisons.join(" ; ")
    : "profil général compatible, à examiner";
  return {
    score, explication, manquantes,
    details: { pertinence, eligibilite: Math.max(0, eligibilite), faisabilite: Math.max(0, pratique) },
  };
}

export async function scorerTout() {
  const { data: orgs, error } = await db.from("organizations").select("*");
  if (error) throw error;
  const { data: opps, error: e2 } = await db
    .from("opportunities")
    .select("*")
    .eq("status", "ouvert");
  if (e2) throw e2;

  let n = 0;
  for (const org of orgs) {
    const { data: legal } = await db
      .from("legal_info")
      .select("doc_type, expires_at")
      .eq("organization_id", org.id);
    const valides = new Set(
      (legal ?? [])
        .filter((l) => !l.expires_at || new Date(l.expires_at) > new Date())
        .map((l) => l.doc_type)
    );

    const lignes = opps.map((opp) => {
      const r = scorer(org, opp, valides);
      return {
        organization_id: org.id,
        opportunity_id: opp.id,
        score: r.score,
        explanation: r.explication,
        missing_documents: r.manquantes,
        score_details: r.details,
      };
    }).filter((l) => l.score >= 30); // sous 30, l'annonce n'est pas proposee

    // Mise a jour du score sans ecraser le statut, le favori ni l'avis du client.
    for (let i = 0; i < lignes.length; i += 200) {
      const { error: e3 } = await db
        .from("matches")
        .upsert(lignes.slice(i, i + 200), { onConflict: "organization_id,opportunity_id" });
      if (e3) throw e3;
    }
    n += lignes.length;
  }
  return n;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  scorerTout()
    .then((n) => console.log(`Score termine (${n} correspondances).`))
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
