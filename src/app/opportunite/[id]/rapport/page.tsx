import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { matchVerrouille } from "@/lib/acces";
import { AnalyseEligibilite, RECOMMANDATIONS, VERDICTS } from "@/components/AnalyseEligibilite";
import { BoutonImprimer } from "@/components/BoutonImprimer";
import { FAMILLES, joursRestants, libelleDelai, montant } from "@/lib/format";
import type { Analyse } from "../../../analyse";

export const metadata = { title: "Rapport d'opportunité — Libaku AI" };

type Opp = {
  title: string; title_fr: string | null; issuer: string | null; family: string; opp_type: string | null; countries: string[];
  deadline: string | null; amount_min: number | null; amount_max: number | null; currency: string | null;
  cofinancing_pct: number | null; duration_months: number | null; is_consortium: boolean | null;
  required_documents: string[]; summary_fr: string | null; url: string;
};

const date = (d: string | Date) => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

// Rapport d'aide a la decision, mis en page pour l'impression A4 et l'export PDF.
export default async function Rapport({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/connexion");
  if (await matchVerrouille(supabase, id)) redirect("/abonnement");

  const { data: m } = await supabase
    .from("matches")
    .select("id, score, explanation, organization_id, opportunities(title, title_fr, issuer, family, opp_type, countries, deadline, amount_min, amount_max, currency, cofinancing_pct, duration_months, is_consortium, required_documents, summary_fr, url)")
    .eq("id", id)
    .maybeSingle();
  if (!m || !m.opportunities) notFound();
  const o = m.opportunities as unknown as Opp;

  const [{ data: org }, { data: ana }, { count: nbRefs }] = await Promise.all([
    supabase.from("organizations").select("name, org_type, legal_status, city, province, logo_url, sectors").eq("id", m.organization_id).single(),
    supabase.from("match_analyses").select("analysis, created_at").eq("match_id", m.id).maybeSingle(),
    supabase.from("org_experiences").select("id", { count: "exact", head: true }).eq("organization_id", m.organization_id),
  ]);
  const a = (ana?.analysis ?? null) as Analyse | null;
  const jours = joursRestants(o.deadline);
  const somme = montant(o.amount_min, o.amount_max, o.currency);
  const reference = `LBK-${new Date().getFullYear()}-${m.id.slice(0, 6).toUpperCase()}`;

  return (
    <div className="rapport-page">
      <div className="rapport-outils">
        <Link href={`/opportunite/${m.id}`} className="btn btn-blanc">← Retour à la fiche</Link>
        <span className="discret">Format A4 · choisissez « Enregistrer au format PDF » dans la fenêtre d'impression.</span>
        <BoutonImprimer />
      </div>

      <article className="rapport">
        <header className="rapport-entete">
          <div className="rapport-marques">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/marque/libaku-logo.webp" alt="Libaku AI" className="rapport-logo-libaku" />
          </div>
          <div className="rapport-meta">
            <span>RAPPORT D'OPPORTUNITÉ</span>
            <span>Réf. {reference}</span>
            <span>{date(new Date())}</span>
          </div>
        </header>

        <section className="rapport-titre">
          <p className="rapport-sur">{FAMILLES[o.family] ?? o.family}{o.issuer ? ` · ${o.issuer}` : ""}</p>
          <h1>{o.title_fr ?? o.title}</h1>
          <div className="rapport-client">
            {org?.logo_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={org.logo_url} alt={`Logo ${org.name}`} />
            )}
            <div>
              <span className="rapport-etiquette-claire">Préparé pour</span>
              <b>{org?.name}</b>
              {(org?.city || org?.province) && <small>{[org?.city, org?.province].filter(Boolean).join(", ")}</small>}
            </div>
          </div>
        </section>

        <section className="rapport-decision">
          <div>
            <span className="rapport-etiquette">Score Libaku</span>
            <strong>{m.score}<small>/100</small></strong>
          </div>
          <div>
            <span className="rapport-etiquette">Éligibilité</span>
            <strong className="rapport-petit">{a ? VERDICTS[a.verdict]?.libelle : "Non analysée"}</strong>
          </div>
          <div>
            <span className="rapport-etiquette">Recommandation</span>
            <strong className="rapport-petit">{a ? RECOMMANDATIONS[a.recommandation] : "—"}</strong>
          </div>
          <div>
            <span className="rapport-etiquette">Date limite</span>
            <strong className="rapport-petit">{o.deadline ? date(o.deadline) : "Non précisée"}</strong>
            <small>{libelleDelai(jours)}</small>
          </div>
        </section>

        <section className="rapport-bloc">
          <h2><span>1</span>L'opportunité en bref</h2>
          {o.summary_fr && <p>{o.summary_fr}</p>}
          <table className="rapport-table">
            <tbody>
              <tr><th>Émetteur</th><td>{o.issuer ?? "—"}</td><th>Type</th><td>{o.opp_type ?? FAMILLES[o.family] ?? "—"}</td></tr>
              <tr><th>Montant</th><td>{somme ?? "Non publié"}</td><th>Pays</th><td>{o.countries.join(", ") || "—"}</td></tr>
              <tr><th>Cofinancement</th><td>{o.cofinancing_pct != null ? `${o.cofinancing_pct} %` : "—"}</td><th>Durée</th><td>{o.duration_months ? `${o.duration_months} mois` : "—"}</td></tr>
              <tr><th>Consortium</th><td>{o.is_consortium == null ? "—" : o.is_consortium ? "Accepté" : "Non"}</td><th>Annonce</th><td className="rapport-url">{o.url}</td></tr>
            </tbody>
          </table>
        </section>

        <section className="rapport-bloc">
          <h2><span>2</span>Pourquoi cette opportunité vous a été proposée</h2>
          <p>{m.explanation ?? "Profil compatible avec l'annonce."}</p>
          <p className="discret">Profil pris en compte : {org?.sectors?.slice(0, 5).join(", ") || "secteurs non renseignés"} · {nbRefs ?? 0} référence{(nbRefs ?? 0) > 1 ? "s" : ""} enregistrée{(nbRefs ?? 0) > 1 ? "s" : ""}.</p>
        </section>

        {a ? (
          <>
            <section className="rapport-bloc">
              <h2><span>3</span>Analyse préliminaire d'éligibilité</h2>
              <AnalyseEligibilite a={a} />
            </section>

            <section className="rapport-bloc rapport-reco">
              <h2><span>4</span>Ce qui peut être décidé</h2>
              <p className={`rapport-verdict reco-${a.recommandation}`}>{RECOMMANDATIONS[a.recommandation]}</p>
              <p>{a.justification_recommandation}</p>
              {a.partenariat && <p><b>Piste de partenariat :</b> {a.partenariat}</p>}
            </section>

            {a.actions.length > 0 && (
              <section className="rapport-bloc">
                <h2><span>5</span>Plan d'action</h2>
                <table className="rapport-table rapport-actions">
                  <thead><tr><th>#</th><th>Action</th><th>Échéance</th></tr></thead>
                  <tbody>{a.actions.map((x, i) => <tr key={i}><td>{i + 1}</td><td>{x.action}</td><td>{x.echeance}</td></tr>)}</tbody>
                </table>
              </section>
            )}
          </>
        ) : (
          <section className="rapport-bloc">
            <h2><span>3</span>Analyse d'éligibilité</h2>
            <p>L'analyse préliminaire n'a pas encore été lancée. Lancez-la depuis la fiche de l'opportunité pour compléter ce rapport.</p>
          </section>
        )}

        {o.required_documents.length > 0 && (
          <section className="rapport-bloc">
            <h2><span>{a ? 6 : 4}</span>Pièces demandées par l'annonce</h2>
            <ul className="rapport-liste">{o.required_documents.map((d) => <li key={d}>{d}</li>)}</ul>
          </section>
        )}

        <footer className="rapport-pied">
          <p>
            Analyse indicative produite par Libaku AI à partir de l'annonce publiée et des informations déclarées par
            l'organisation. Elle ne remplace pas la lecture du dossier d'appel d'offres (DAO) ou des termes de référence.
          </p>
          <p><b>Libaku AI</b> — un produit de CO ITECH SOLUTIONS, Kinshasa · {reference}{ana?.created_at ? ` · analyse du ${date(ana.created_at)}` : ""}</p>
        </footer>
      </article>
    </div>
  );
}
