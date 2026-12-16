import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { matchVerrouille } from "@/lib/acces";
import { BoutonImprimer } from "@/components/BoutonImprimer";
import { BoutonRedaction } from "@/components/BoutonRedaction";
import { iaDisponible, MESSAGE_IA_PAUSE } from "@/lib/ia";
import { BoutonCopier } from "@/components/BoutonCopier";
import type { Brouillon } from "../../../redaction";

export const metadata = { title: "Préparer ma réponse — Libaku AI" };

const paragraphes = (t: string) => t.split(/\n{2,}|\n/).map((p) => p.trim()).filter(Boolean);
const dateFr = (d: string | Date) => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

// Premier jet de reponse redige par l'IA, a relire, completer et adapter.
export default async function Redaction({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/connexion");
  if (await matchVerrouille(supabase, id)) redirect("/abonnement");
  const iaActive = await iaDisponible();

  const { data: m } = await supabase
    .from("matches")
    .select("id, organization_id, opportunities(title, title_fr, issuer, deadline)")
    .eq("id", id)
    .maybeSingle();
  if (!m || !m.opportunities) notFound();
  const o = m.opportunities as unknown as { title: string; title_fr: string | null; issuer: string | null; deadline: string | null };

  const [{ data: org }, { data: brouillon }] = await Promise.all([
    supabase.from("organizations").select("name, logo_url").eq("id", m.organization_id).single(),
    supabase.from("match_drafts").select("content, created_at").eq("match_id", m.id).maybeSingle(),
  ]);
  const b = (brouillon?.content ?? null) as Brouillon | null;
  const texteNote = b ? b.note_methodologique.map((s) => `${s.titre}\n\n${s.contenu}`).join("\n\n") : "";

  return (
    <div className="rapport-page">
      <div className="rapport-outils">
        <Link href={`/opportunite/${m.id}`} className="btn btn-blanc">← Retour à la fiche</Link>
        <span style={{ display: "inline-flex", gap: 10, flexWrap: "wrap" }}>
          {iaActive ? <BoutonRedaction matchId={m.id} relance={!!b} /> : <span className="ia-pause">{MESSAGE_IA_PAUSE}</span>}
          {b && <BoutonImprimer />}
        </span>
      </div>

      <article className="rapport">
        <header className="rapport-entete">
          <div className="rapport-marques">
            {org?.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={org.logo_url} alt={`Logo ${org.name}`} className="rapport-logo-libaku" />
            ) : <strong style={{ fontFamily: "var(--titre)", fontSize: 20 }}>{org?.name}</strong>}
          </div>
          <div className="rapport-meta">
            <span>PROJET DE RÉPONSE</span>
            <span>{b ? `Brouillon du ${dateFr(brouillon!.created_at)}` : "À générer"}</span>
          </div>
        </header>

        <section className="rapport-titre">
          <p className="rapport-sur">{o.issuer ?? "Opportunité"}{o.deadline ? ` · date limite ${dateFr(o.deadline)}` : ""}</p>
          <h1>{o.title_fr ?? o.title}</h1>
          <p className="rapport-pour">Soumission de <b>{org?.name}</b></p>
        </section>

        {!b ? (
          <section className="rapport-bloc">
            <p>
              Libaku AI rédige un premier jet à partir de l'annonce (et de ses pièces jointes lues), de votre profil,
              de vos références et de l'analyse d'éligibilité : lettre de soumission, note méthodologique et tableau
              de références similaires. Rien n'est inventé : les informations manquantes apparaissent entre crochets
              [À COMPLÉTER].
            </p>
          </section>
        ) : (
          <>
            <p className="redaction-avertissement">
              Premier jet généré par l'IA : relisez, complétez les passages entre crochets et adaptez avant tout dépôt.
            </p>

            <section className="rapport-bloc">
              <h2><span>1</span>Lettre de soumission <BoutonCopier texte={`Objet : ${b.objet}\n\n${b.lettre_soumission}`} /></h2>
              {b.objet && <p><b>Objet :</b> {b.objet}</p>}
              {paragraphes(b.lettre_soumission).map((p, i) => <p key={i}>{p}</p>)}
            </section>

            <section className="rapport-bloc">
              <h2><span>2</span>Note méthodologique <BoutonCopier texte={texteNote} /></h2>
              {b.note_methodologique.map((s, i) => (
                <div key={i} className="redaction-section">
                  <h3>{s.titre}</h3>
                  {paragraphes(s.contenu).map((p, k) => <p key={k}>{p}</p>)}
                </div>
              ))}
            </section>

            {b.references_similaires.length > 0 && (
              <section className="rapport-bloc">
                <h2><span>3</span>Références similaires</h2>
                <table className="rapport-table rapport-actions">
                  <thead><tr><th>Mission</th><th>Client</th><th>Année</th><th>Montant</th><th>Lien avec l'offre</th></tr></thead>
                  <tbody>
                    {b.references_similaires.map((r, i) => (
                      <tr key={i}><td>{r.titre}</td><td>{r.client}</td><td>{r.annee}</td><td>{r.montant}</td><td>{r.pertinence}</td></tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}

            {b.points_a_completer.length > 0 && (
              <section className="rapport-bloc rapport-reco">
                <h2><span>4</span>À compléter avant dépôt</h2>
                <ul className="rapport-liste">{b.points_a_completer.map((p, i) => <li key={i}>{p}</li>)}</ul>
              </section>
            )}
          </>
        )}

        <footer className="rapport-pied">
          <p>Document de travail préparé avec Libaku AI. Il ne remplace pas la lecture du dossier d'appel d'offres.</p>
        </footer>
      </article>
    </div>
  );
}
