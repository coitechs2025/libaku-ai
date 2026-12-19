import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { mettreAJourSuivi } from "../actions";
import { CoquilleApp } from "@/components/CoquilleApp";
import { IcoSignet } from "@/components/Icones";
import { FAMILLES, joursRestants, libelleDelai, montant } from "@/lib/format";
import { organisationActive } from "@/lib/organisation";
import { accesOrganisation, ESSAI_CONSULTANT, verrouillees } from "@/lib/acces";

type Opportunite = {
  id: string;
  title: string;
  title_fr: string | null;
  issuer: string | null;
  family: "marche" | "subvention" | "innovation" | "bourse" | "recherche";
  deadline: string | null;
  amount_min: number | null;
  amount_max: number | null;
  currency: string | null;
  is_dilutive: boolean | null;
  created_at: string;
};

type Correspondance = {
  id: string;
  created_at: string;
  score: number;
  explanation: string | null;
  is_favorite: boolean;
  missing_documents: string[];
  opportunities: Opportunite | null;
};

const ONGLETS_TOUS: [string, string][] = [
  ["", "Toutes"],
  ["marche", "Marchés"],
  ["subvention", "Subventions"],
  ["innovation", "Innovation"],
  ["bourse", "Bourses"],
  ["recherche", "Recherche"],
];

export default async function TableauDeBord({
  searchParams,
}: {
  searchParams: Promise<{ famille?: string; vue?: string; bienvenue?: string; limite?: string }>;
}) {
  const { famille, vue, bienvenue, limite } = await searchParams;
  const sauvegardes = vue === "sauvegardes";
  const supabase = await createClient();

  const { active } = await organisationActive();
  if (!active) redirect("/demarrage");
  const membre = { organization_id: active.organization_id };

  const { data, error } = await supabase
    .from("matches")
    .select(
      "id, created_at, score, score_details, explanation, is_favorite, missing_documents, opportunities!inner(id, title, title_fr, issuer, family, deadline, amount_min, amount_max, currency, is_dilutive, created_at)"
    )
    .eq("organization_id", membre.organization_id)
    .neq("status", "ignore")
    .gte("score", 25) // sous 25 : ecartee (hors metier selon la verification du CV)
    .order("score", { ascending: false })
    .limit(400);

  const acces = await accesOrganisation(supabase, membre.organization_id);
  const { data: orgCv } = await supabase.from("organizations").select("cv_updated_at").eq("id", membre.organization_id).maybeSingle();
  const cvPresent = !!orgCv?.cv_updated_at;
  // Seules les offres verifiees par le recruteur IA (metier ou activite confirmes) sont affichees.
  const brutes = ((data ?? []) as unknown as (Correspondance & { score_details: { empreinte?: string; metier?: { cle?: string; retenu?: boolean } } | null })[]).filter((m) => m.opportunities);
  const verifiee = (m: (typeof brutes)[number]) => !!m.score_details?.metier && m.score_details.metier.cle === m.score_details.empreinte;
  const enVerification = brutes.filter((m) => !verifiee(m) && !m.is_favorite).length;
  const ecartees = brutes.filter((m) => verifiee(m) && !m.score_details!.metier!.retenu).length;
  const toutes = brutes.filter((m) => m.is_favorite || (verifiee(m) && m.score_details!.metier!.retenu)).slice(0, 200);
  const fermees = verrouillees(acces, toutes);
  // Onglets utiles seulement : ceux des familles presentes (plus « Toutes »).
  const presentes = new Set(toutes.map((m) => m.opportunities!.family));
  const ONGLETS = ONGLETS_TOUS.filter(([cle]) => !cle || presentes.has(cle as Opportunite["family"]) || cle === famille);
  const nbVerrouillees = fermees.size;
  const ouvertes = toutes.filter((m) => {
    const j = joursRestants(m.opportunities!.deadline);
    return j === null || j >= 0;
  });

  // Chiffres du haut, calcules sur les opportunites encore ouvertes
  const ilYa7j = Date.now() - 7 * 86_400_000;
  const nouvelles = ouvertes.filter((m) => new Date(m.opportunities!.created_at).getTime() >= ilYa7j).length;
  const fortes = ouvertes.filter((m) => m.score >= 80).length;
  const urgentes = ouvertes.filter((m) => {
    const j = joursRestants(m.opportunities!.deadline);
    return j !== null && j <= 7;
  }).length;
  const pieces = ouvertes.filter((m) => m.missing_documents.length > 0).length;

  const lignes = ouvertes
    .filter((m) => !sauvegardes || m.is_favorite)
    .filter((m) => !famille || m.opportunities!.family === famille)
    .slice(0, 60);

  const nom = active.nom;
  const aujourdhui = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Kinshasa" });
  const lien = (f: string) => {
    const p = new URLSearchParams();
    if (sauvegardes) p.set("vue", "sauvegardes");
    if (f) p.set("famille", f);
    const q = p.toString();
    return `/tableau-de-bord${q ? `?${q}` : ""}`;
  };

  return (
    <CoquilleApp actif={sauvegardes ? "sauvegardes" : "opportunites"}>
      <header className="entete-page">
        <div>
          <p className="discret" style={{ margin: 0, textTransform: "capitalize" }}>{aujourdhui} · {nom}</p>
          <h1>{sauvegardes ? "Vos opportunités sauvegardées" : "Vos opportunités"}</h1>
        </div>
      </header>

      {bienvenue && (
        <div className="carte" style={{ marginTop: 24, background: "var(--foret)", color: "var(--fond)", border: 0 }}>
          <h2 style={{ fontSize: 24 }}>Profil créé. Bienvenue sur Libaku.</h2>
          <p style={{ margin: "8px 0 0", color: "var(--menthe)" }}>
            {toutes.length
              ? `Votre première collecte est prête : ${toutes.length} opportunité${toutes.length > 1 ? "s" : ""} notée${toutes.length > 1 ? "s" : ""} pour ${nom}.`
              : `Les opportunités notées pour ${nom} apparaîtront ici après le prochain passage de la collecte (toutes les 2 heures).`}
          </p>
        </div>
      )}
      {acces.pilote && (
        <p className="puce-pilote" role="note"><b>Phase pilote</b> — tout Libaku vous est offert : opportunités, analyses, premiers jets et rapports.</p>
      )}
      {acces.mode === "essai" && acces.essaiFin && (
        <div className="bandeau-paiement" role="region" aria-label="Activer l'abonnement">
          <div>
            <h2>{acces.consultant
              ? `Votre essai : ${ESSAI_CONSULTANT.opportunites} missions offertes${nbVerrouillees > 0 ? `, ${nbVerrouillees} autre${nbVerrouillees > 1 ? "s" : ""} vous attend${nbVerrouillees > 1 ? "ent" : ""}` : ""}`
              : nbVerrouillees > 0 ? `${nbVerrouillees} nouvelle${nbVerrouillees > 1 ? "s" : ""} opportunité${nbVerrouillees > 1 ? "s" : ""} vous attend${nbVerrouillees > 1 ? "ent" : ""}` : "Votre essai gratuit est terminé"}</h2>
            <p>
              {acces.consultant
                ? `Vos ${ESSAI_CONSULTANT.opportunites} meilleures missions sont ouvertes, avec une analyse d'éligibilité offerte. Dès 3 $/mois, recevez toutes les missions qui correspondent à votre CV.`
                : "Votre première collecte reste consultable. Pour débloquer les nouvelles opportunités, les analyses d'éligibilité et la rédaction assistée, activez votre abonnement par M-Pesa, Airtel Money ou Orange Money."}
            </p>
          </div>
          <Link href="/abonnement" className="btn btn-ambre">Activer mon abonnement</Link>
        </div>
      )}
      {limite && <p className="puce" style={{ marginTop: 16 }}>Un compte peut gérer au maximum 3 organisations.</p>}

      {!sauvegardes && (
        <div className="chiffres">
          <div className="chiffre"><span>Nouvelles cette semaine</span><strong>{nouvelles}</strong></div>
          <div className="chiffre"><span>Score de 80 ou plus</span><strong style={{ color: "var(--vert)" }}>{fortes}</strong></div>
          <div className="chiffre"><span>Clôture sous 7 jours</span><strong style={{ color: "var(--urgent)" }}>{urgentes}</strong></div>
          <div className="chiffre"><span>Pièces à vérifier</span><strong>{pieces}</strong></div>
        </div>
      )}

      <nav className="onglets" aria-label="Filtrer par famille">
        {ONGLETS.map(([cle, libelle]) => (
          <Link key={cle || "toutes"} href={lien(cle)} className={(famille ?? "") === cle ? "onglet actif" : "onglet"}>
            {libelle}
          </Link>
        ))}
      </nav>

      {error && <p className="erreur">{error.message}</p>}
      {acces.consultant && !cvPresent && !sauvegardes && (
        <div className="cv-rappel">
          <div><b>Ajoutez votre CV : vos offres seront bien plus précises.</b>
            <span>Libaku compare chaque annonce à votre vrai parcours, et peut ensuite vous préparer un CV adapté et une lettre pour chaque offre.</span></div>
          <Link href="/profil#cv" className="btn btn-ambre">Ajouter mon CV</Link>
        </div>
      )}
      {enVerification > 0 && !sauvegardes && (
        <p className="verif-encours">
          <b>{enVerification} offre{enVerification > 1 ? "s" : ""} en cours de vérification.</b> Libaku compare chaque annonce à votre
          {acces.consultant ? " CV" : " profil et à vos références"} avant de vous la montrer ; celles qui ne correspondent pas à votre métier sont écartées.
        </p>
      )}

      <div className="liste">
        {lignes.length === 0 && (
          <div className="carte vide">
            <h2>{sauvegardes ? "Aucune opportunité sauvegardée" : ecartees > 0 ? "Aucune offre à la hauteur de votre profil pour l'instant" : "Rien pour l'instant"}</h2>
            <p className="discret" style={{ maxWidth: 560, margin: "12px auto 0", fontSize: 15 }}>
              {sauvegardes
                ? "Utilisez le bouton signet d'une opportunité pour la retrouver ici."
                : ecartees > 0
                  ? `Libaku a déjà examiné ${ecartees} offre${ecartees > 1 ? "s" : ""} pour vous et les a écartées : elles ne correspondaient pas vraiment à votre métier. Plutôt que de vous envoyer des offres hors sujet, Libaku continue de chercher toutes les deux heures et vous prévient par e-mail dès qu'une offre vous correspond.`
                  : "La collecte tourne toutes les deux heures. Plus votre profil est précis (métier, compétences, CV), meilleurs sont les résultats."}
            </p>
            {!sauvegardes && <Link href="/profil" className="btn btn-foret" style={{ marginTop: 24 }}>Compléter mon profil</Link>}
          </div>
        )}

        {lignes.map((m) => {
          const o = m.opportunities!;
          const jours = joursRestants(o.deadline);
          const somme = montant(o.amount_min, o.amount_max, o.currency);
          if (fermees.has(m.id)) {
            return (
              <article key={m.id} className="opp verrouillee">
                <div className={m.score >= 80 ? "score haut" : "score"} aria-label={`Score ${m.score} sur 100`}>{m.score}</div>
                <div className="opp-corps" aria-hidden="true">
                  <div className="opp-meta"><span className={`etiquette fam-${o.family}`}>{FAMILLES[o.family]}</span></div>
                  <span className="opp-titre">Opportunité réservée aux abonnés</span>
                  <p className="opp-pourquoi">Détails visibles après activation de l'abonnement.</p>
                </div>
                <div className="opp-cote">
                  <div style={{ fontSize: 14, fontWeight: 600 }}>{libelleDelai(jours)}</div>
                  <Link href="/abonnement" className="btn btn-ambre" style={{ minHeight: 44, fontSize: 14, padding: "0 18px" }}>Débloquer</Link>
                </div>
              </article>
            );
          }
          return (
            <article key={m.id} className="opp">
              <div className={m.score >= 80 ? "score haut" : "score"} aria-label={`Score ${m.score} sur 100`}>{m.score}</div>
              <div className="opp-corps">
                <div className="opp-meta">
                  <span className={`etiquette fam-${o.family}`}>{FAMILLES[o.family]}</span>
                  {o.issuer && <span className="discret" style={{ fontSize: 13 }}>{o.issuer}</span>}
                  {o.family === "innovation" && o.is_dilutive === false && <span className="puce">Sans prise de participation</span>}
                  {o.family === "innovation" && o.is_dilutive === true && <span className="puce" style={{ color: "var(--urgent)", background: "var(--urgent-pale)" }}>Contre des parts</span>}
                </div>
                <Link href={`/opportunite/${m.id}`} className="opp-titre">{o.title_fr ?? o.title}</Link>
                {m.explanation && <p className="opp-pourquoi">Pourquoi : {m.explanation}</p>}
                {m.missing_documents.length > 0 && (
                  <p className="opp-pourquoi urgent" style={{ fontSize: 13 }}>Pièces à vérifier : {m.missing_documents.join(", ")}</p>
                )}
              </div>
              <div className="opp-cote">
                <div style={{ fontSize: 14, fontWeight: 600, color: jours !== null && jours <= 7 ? "var(--urgent)" : "var(--encre)" }}>{libelleDelai(jours)}</div>
                {somme && <div className="discret" style={{ fontSize: 13 }}>{somme}</div>}
                <div className="opp-actions">
                  <form action={mettreAJourSuivi}>
                    <input type="hidden" name="match_id" value={m.id} />
                    <input type="hidden" name="champ" value="favori" />
                    <input type="hidden" name="valeur" value={String(!m.is_favorite)} />
                    <button className="btn btn-blanc btn-icone" aria-label={m.is_favorite ? "Retirer des sauvegardes" : "Sauvegarder"} style={{ color: m.is_favorite ? "var(--vert)" : "var(--gris)" }}>
                      <IcoSignet plein={m.is_favorite} />
                    </button>
                  </form>
                  <Link href={`/opportunite/${m.id}`} className="btn btn-foret" style={{ minHeight: 44, fontSize: 14, padding: "0 18px" }}>Voir la fiche</Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </CoquilleApp>
  );
}
