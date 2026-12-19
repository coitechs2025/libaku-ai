import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { matchVerrouille } from "@/lib/acces";
import { BoutonImprimer } from "@/components/BoutonImprimer";
import { BoutonCandidature } from "@/components/BoutonCandidature";
import { BoutonCopier } from "@/components/BoutonCopier";
import { iaDisponible, MESSAGE_IA_PAUSE } from "@/lib/ia";
import { LIBELLES, paragraphes, SEUIL_CANDIDATURE, type Candidature } from "@/lib/candidature";

export const metadata = { title: "Mon CV et ma lettre pour cette offre — Libaku AI" };

const dateFr = (d: string | Date) => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

export default async function DossierCandidature({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/connexion");
  if (await matchVerrouille(supabase, id)) redirect("/abonnement");

  const { data: m } = await supabase.from("matches")
    .select("id, score, organization_id, opportunities(title, title_fr, issuer, deadline)")
    .eq("id", id).maybeSingle();
  if (!m || !m.opportunities) notFound();
  const o = m.opportunities as unknown as { title: string; title_fr: string | null; issuer: string | null; deadline: string | null };

  const [{ data: org }, { data: dossier }, iaActive] = await Promise.all([
    supabase.from("organizations").select("name, org_type, cv_updated_at").eq("id", m.organization_id).single(),
    supabase.from("match_candidatures").select("content, created_at").eq("match_id", m.id).maybeSingle(),
    iaDisponible(),
  ]);
  if (org?.org_type !== "consultant") redirect(`/opportunite/${m.id}/redaction`);
  const c = (dossier?.content ?? null) as Candidature | null;
  const eligible = m.score >= SEUIL_CANDIDATURE;
  const L = LIBELLES[c?.langue === "en" ? "en" : "fr"];
  const couverts = c ? c.adequation.filter((a) => a.niveau === "fort").length + c.adequation.filter((a) => a.niveau === "partiel").length * 0.5 : 0;
  const taux = c && c.adequation.length ? Math.round((couverts / c.adequation.length) * 100) : null;

  return (
    <div className="rapport-page">
      <div className="rapport-outils">
        <Link href={`/opportunite/${m.id}`} className="btn btn-blanc">← Retour à la fiche</Link>
        <span style={{ display: "inline-flex", gap: 10, flexWrap: "wrap", alignItems: "flex-start" }}>
          {c && <a className="btn btn-foret" href={`/opportunite/${m.id}/candidature/word?doc=cv`}>CV en Word</a>}
          {c && <a className="btn btn-foret" href={`/opportunite/${m.id}/candidature/word?doc=lettre`}>Lettre en Word</a>}
          {c && <BoutonImprimer />}
          {eligible && org?.cv_updated_at && (iaActive ? <BoutonCandidature matchId={m.id} relance={!!c} /> : <span className="ia-pause">{MESSAGE_IA_PAUSE}</span>)}
        </span>
      </div>

      {!c ? (
        <article className="rapport cand-intro">
          <p className="cand-sur">{o.issuer ?? "Opportunité"}{o.deadline ? ` · date limite ${dateFr(o.deadline)}` : ""} · score {m.score}/100</p>
          <h1>{o.title_fr ?? o.title}</h1>
          <h2>Votre dossier de candidature, prêt à envoyer</h2>
          <p>Libaku AI lit l'annonce et ses termes de référence, repère ce que le recruteur cherche vraiment, puis
            retrouve dans votre CV les preuves qui y répondent. Il en tire trois documents :</p>
          <div className="cand-trois">
            <div><b>1. Votre CV réécrit pour cette offre</b><span>Titre ciblé, profil sur mesure, atouts clés, expériences les plus pertinentes en premier, avec le vocabulaire des TdR.</span></div>
            <div><b>2. Votre lettre de motivation</b><span>Une lettre propre à cette mission, appuyée sur vos réalisations réelles. Aucune formule toute faite.</span></div>
            <div><b>3. Votre tableau d'adéquation</b><span>Chaque exigence de l'offre, la preuve tirée de votre CV, et ce qu'il reste à compléter avant l'envoi.</span></div>
          </div>
          <p className="cand-garantie">Rien n'est inventé : diplômes, employeurs, dates et chiffres viennent uniquement de votre CV. Les deux documents se téléchargent en Word, modifiables, ou en PDF.</p>
          {!eligible && <p className="erreur">Ce service est proposé pour les offres à {SEUIL_CANDIDATURE}/100 et plus : celle-ci est à {m.score}/100.</p>}
          {eligible && !org?.cv_updated_at && <p className="erreur">Ajoutez d'abord votre CV (PDF) dans <Link href="/profil">Mon profil</Link> : Libaku l'adapte ensuite à chaque offre.</p>}
        </article>
      ) : (
        <>
          <section className="cand-analyse">
            <div className="cand-analyse-tete">
              <div>
                <p className="cand-sur">Dossier préparé le {dateFr(dossier!.created_at)} · {o.issuer ?? ""}</p>
                <h2>{o.title_fr ?? o.title}</h2>
              </div>
              {taux !== null && <div className="cand-taux"><strong>{taux}%</strong><span>des exigences couvertes par votre CV</span></div>}
            </div>
            <table className="cand-adequation">
              <thead><tr><th>Ce que demande l'offre</th><th>Votre preuve</th><th></th></tr></thead>
              <tbody>
                {c.adequation.map((a, i) => (
                  <tr key={i}><td>{a.exigence}</td><td>{a.preuve}</td><td><span className={`cand-niveau ${a.niveau}`}>{a.niveau === "fort" ? "Couvert" : a.niveau === "partiel" ? "Partiel" : "À combler"}</span></td></tr>
                ))}
              </tbody>
            </table>
            {c.conseils.length > 0 && (
              <div className="cand-conseils">
                <b>Avant d'envoyer :</b>
                <ul>{c.conseils.map((x, i) => <li key={i}>{x}</li>)}</ul>
              </div>
            )}
          </section>

          <article className="rapport cv-feuille">
            <header className="cv-tete">
              <h1>{c.cv.nom}</h1>
              <p className="cv-titre">{c.cv.titre_cible}</p>
              <p className="cv-contacts">{c.cv.coordonnees.join("  ·  ")}</p>
            </header>
            <section className="cv-bloc"><h2>{L.profil}</h2><p>{c.cv.profil}</p></section>
            {c.cv.atouts.length > 0 && (
              <section className="cv-bloc cv-atouts"><h2>{L.atouts}</h2>
                <ul>{c.cv.atouts.map((a, i) => <li key={i}><b>{a.titre}</b>{a.preuve}</li>)}</ul>
              </section>
            )}
            {c.cv.competences.length > 0 && (
              <section className="cv-bloc"><h2>{L.competences}</h2>
                <div className="cv-competences">{c.cv.competences.map((g, i) => <div key={i}><b>{g.domaine}</b><span>{g.elements.join(" · ")}</span></div>)}</div>
              </section>
            )}
            {c.cv.experiences.length > 0 && (
              <section className="cv-bloc"><h2>{L.experiences}</h2>
                {c.cv.experiences.map((e, i) => (
                  <div key={i} className="cv-exp">
                    <div className="cv-exp-tete"><span><b>{e.poste}</b> · {e.organisation}{e.lieu ? `, ${e.lieu}` : ""}</span><em>{e.periode}</em></div>
                    {e.contexte && <p className="cv-contexte">{e.contexte}</p>}
                    <ul>{e.realisations.map((r, k) => <li key={k}>{r}</li>)}</ul>
                  </div>
                ))}
              </section>
            )}
            {c.cv.autres_experiences.length > 0 && (
              <section className="cv-bloc"><h2>{L.autres}</h2>
                {c.cv.autres_experiences.map((e, i) => <p key={i} className="cv-ligne"><em>{e.periode}</em><span><b>{e.poste}</b>, {e.organisation}</span></p>)}
              </section>
            )}
            {c.cv.formation.length > 0 && (
              <section className="cv-bloc"><h2>{L.formation}</h2>
                {c.cv.formation.map((f, i) => <p key={i} className="cv-ligne"><em>{f.annee}</em><span><b>{f.diplome}</b>, {f.etablissement}</span></p>)}
              </section>
            )}
            {c.cv.certifications.length > 0 && <section className="cv-bloc"><h2>{L.certifications}</h2><ul>{c.cv.certifications.map((x, i) => <li key={i}>{x}</li>)}</ul></section>}
            <div className="cv-deux">
              {c.cv.langues.length > 0 && <section className="cv-bloc"><h2>{L.langues}</h2><p>{c.cv.langues.map((l) => `${l.langue} : ${l.niveau}`).join("  ·  ")}</p></section>}
              {c.cv.outils.length > 0 && <section className="cv-bloc"><h2>{L.outils}</h2><p>{c.cv.outils.join(" · ")}</p></section>}
            </div>
          </article>

          <article className="rapport cv-feuille lettre-feuille">
            <div className="lettre-exp"><b>{c.cv.nom}</b>{c.cv.coordonnees.map((x, i) => <span key={i}>{x}</span>)}</div>
            <p className="lettre-date">{c.lettre.lieu_date}</p>
            <p className="lettre-dest">{paragraphes(c.lettre.destinataire).map((l, i) => <span key={i}>{l}</span>)}</p>
            <p className="lettre-objet"><b>{c.langue === "en" ? "Subject" : "Objet"} : {c.lettre.objet}</b>{c.lettre.reference && <><br />{c.langue === "en" ? "Reference" : "Référence"} : {c.lettre.reference}</>}
              <BoutonCopier texte={`${c.lettre.objet}\n\n${c.lettre.corps}\n\n${c.lettre.formule}\n\n${c.lettre.signature}`} />
            </p>
            {paragraphes(c.lettre.corps).map((p, i) => <p key={i} className="lettre-par">{p}</p>)}
            <p className="lettre-par">{c.lettre.formule}</p>
            <p className="lettre-signature">{c.lettre.signature}</p>
          </article>
          <p className="cand-pied">Documents préparés avec Libaku AI à partir de votre CV. Relisez-les et ajustez-les avant tout envoi.</p>
        </>
      )}
    </div>
  );
}
