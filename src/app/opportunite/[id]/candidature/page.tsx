import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { matchVerrouille } from "@/lib/acces";
import { BoutonImprimer } from "@/components/BoutonImprimer";
import { BoutonCandidature } from "@/components/BoutonCandidature";
import { BoutonCopier } from "@/components/BoutonCopier";
import { iaDisponible, MESSAGE_IA_PAUSE } from "@/lib/ia";
import { detecterPieces, LIBELLES, paragraphes, SEUIL_CANDIDATURE, type Candidature, type Pieces } from "@/lib/candidature";
import { OffreFinanciereEditable } from "@/components/OffreFinanciereEditable";
import { clientAdmin } from "@/lib/paiements";

export const metadata = { title: "Mon dossier de candidature — Libaku AI" };

const dateFr = (d: string | Date) => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

export default async function DossierCandidature({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/connexion");
  if (await matchVerrouille(supabase, id)) redirect("/abonnement");

  const { data: m } = await supabase.from("matches")
    .select("id, score, organization_id, opportunities(title, title_fr, issuer, deadline, summary_fr, required_documents, raw_item_id)")
    .eq("id", id).maybeSingle();
  if (!m || !m.opportunities) notFound();
  const o = m.opportunities as unknown as { title: string; title_fr: string | null; issuer: string | null; deadline: string | null; summary_fr: string | null; required_documents: string[] | null; raw_item_id: string | null };
  let texteBrut = "";
  if (o.raw_item_id) {
    try { const { data: brut } = await clientAdmin().from("raw_items").select("content").eq("id", o.raw_item_id).maybeSingle(); texteBrut = (brut?.content ?? "").slice(0, 40000); } catch { /* texte integral facultatif */ }
  }
  const detection = detecterPieces(`${o.title_fr ?? ""} ${o.summary_fr ?? ""} ${(o.required_documents ?? []).join(" ")} ${texteBrut}`);
  const choixInitial: Pieces = { lettre: detection.lettre, offre_technique: detection.offre_technique, offre_financiere: detection.offre_financiere, pages: detection.pages };
  const demande = ["CV", ...(detection.lettre ? ["lettre de motivation"] : []), ...(detection.offre_technique ? [`offre technique${detection.indices.some((x) => x.startsWith("Limite")) ? ` (${detection.pages} pages max.)` : ""}`] : []), ...(detection.offre_financiere ? ["offre financière"] : [])];

  const [{ data: org }, { data: dossier }, iaActive] = await Promise.all([
    supabase.from("organizations").select("name, org_type, cv_updated_at").eq("id", m.organization_id).single(),
    supabase.from("match_candidatures").select("content, created_at").eq("match_id", m.id).maybeSingle(),
    iaDisponible(),
  ]);
  if (org?.org_type !== "consultant") redirect(`/opportunite/${m.id}/redaction`);
  const c = (dossier?.content ?? null) as Candidature | null;
  const eligible = m.score >= SEUIL_CANDIDATURE;
  const L = LIBELLES[c?.langue === "en" ? "en" : "fr"];
  const avecLettre = !!c && (c.pieces ? c.pieces.lettre : true) && !!c.lettre?.corps;
  const motsTech = c?.offre_technique ? [c.offre_technique.titre, ...c.offre_technique.sections.map((x) => `${x.titre} ${x.contenu}`), ...c.offre_technique.plan_travail.map((r) => `${r.activite} ${r.livrable} ${r.periode}`)].join(" ").split(/\s+/).length : 0;
  const peutGenerer = eligible && !!org?.cv_updated_at && iaActive;
  const bandeauDemande = (
    <div className="cand-demande">
      <b>Ce que demande l'annonce : {demande.join(" + ")}</b>
      <span>{detection.indices.length ? `Repéré dans l'annonce : ${detection.indices.join(" · ")}` : "Aucune pièce particulière repérée dans l'annonce : vérifiez les TdR et cochez ce qu'il faut ci-dessous."}</span>
    </div>
  );
  const couverts = c ? c.adequation.filter((a) => a.niveau === "fort").length + c.adequation.filter((a) => a.niveau === "partiel").length * 0.5 : 0;
  const taux = c && c.adequation.length ? Math.round((couverts / c.adequation.length) * 100) : null;

  return (
    <div className="rapport-page">
      <div className="rapport-outils">
        <Link href={`/opportunite/${m.id}`} className="btn btn-blanc">← Retour à la fiche</Link>
        <span style={{ display: "inline-flex", gap: 10, flexWrap: "wrap", alignItems: "flex-start" }}>
          {c && <a className="btn btn-foret" href={`/opportunite/${m.id}/candidature/word?doc=cv`}>CV en Word</a>}
          {c && avecLettre && <a className="btn btn-foret" href={`/opportunite/${m.id}/candidature/word?doc=lettre`}>Lettre en Word</a>}
          {c?.offre_technique && <a className="btn btn-foret" href={`/opportunite/${m.id}/candidature/word?doc=technique`}>Offre technique en Word</a>}
          {c && <BoutonImprimer />}
        </span>
      </div>

      {!c ? (
        <article className="rapport cand-intro">
          <p className="cand-sur">{o.issuer ?? "Opportunité"}{o.deadline ? ` · date limite ${dateFr(o.deadline)}` : ""} · score {m.score}/100</p>
          <h1>{o.title_fr ?? o.title}</h1>
          <h2>Votre dossier de candidature, prêt à envoyer</h2>
          <p>Libaku AI lit l'annonce et ses termes de référence, repère les pièces exigées et ce que le recruteur cherche
            vraiment, puis retrouve dans votre CV les preuves qui y répondent. Il prépare exactement les pièces demandées :</p>
          <div className="cand-trois">
            <div><b>CV adapté à l'offre</b><span>Titre ciblé, profil sur mesure, atouts clés, expériences les plus pertinentes en premier. Toujours inclus, avec le tableau d'adéquation.</span></div>
            <div><b>Lettre de motivation</b><span>Quand l'annonce la demande : une lettre propre à cette mission, appuyée sur vos réalisations réelles.</span></div>
            <div><b>Offre technique et financière</b><span>Pour les appels à consultants : compréhension des TdR, méthodologie et plan de travail dans la limite de pages ; budget à chiffrer.</span></div>
          </div>
          {bandeauDemande}
          {peutGenerer && <BoutonCandidature matchId={m.id} detection={choixInitial} />}
          {eligible && org?.cv_updated_at && !iaActive && <p className="ia-pause">{MESSAGE_IA_PAUSE}</p>}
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
            {bandeauDemande}
            {peutGenerer && (
              <details className="cand-regen">
                <summary>Changer les pièces ou régénérer le dossier</summary>
                <BoutonCandidature matchId={m.id} detection={c.pieces ?? choixInitial} relance />
              </details>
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

          {avecLettre && <article className="rapport cv-feuille lettre-feuille">
            <div className="lettre-exp"><b>{c.cv.nom}</b>{c.cv.coordonnees.map((x, i) => <span key={i}>{x}</span>)}</div>
            <p className="lettre-date">{c.lettre.lieu_date}</p>
            <p className="lettre-dest">{paragraphes(c.lettre.destinataire).map((l, i) => <span key={i}>{l}</span>)}</p>
            <p className="lettre-objet"><b>{c.langue === "en" ? "Subject" : "Objet"} : {c.lettre.objet}</b>{c.lettre.reference && <><br />{c.langue === "en" ? "Reference" : "Référence"} : {c.lettre.reference}</>}
              <BoutonCopier texte={`${c.lettre.objet}\n\n${c.lettre.corps}\n\n${c.lettre.formule}\n\n${c.lettre.signature}`} />
            </p>
            {paragraphes(c.lettre.corps).map((p, i) => <p key={i} className="lettre-par">{p}</p>)}
            <p className="lettre-par">{c.lettre.formule}</p>
            <p className="lettre-signature">{c.lettre.signature}</p>
          </article>}

          {c.offre_technique && (
            <article className="rapport cv-feuille offre-feuille">
              <p className="offre-nom">{c.cv.nom}</p>
              <h1 className="offre-type">{c.langue === "en" ? "Technical proposal" : "Offre technique"}</h1>
              <p className="cv-titre">{c.offre_technique.titre}</p>
              <p className="offre-pages">≈ {Math.max(1, Math.round((motsTech / 430) * 10) / 10).toLocaleString("fr-FR")} page(s) Word{c.pieces?.pages ? ` · limite fixée : ${c.pieces.pages} pages` : ""}</p>
              {c.offre_technique.sections.map((x, i) => (
                <section key={i} className="cv-bloc">
                  <h2>{i + 1}. {x.titre}</h2>
                  {paragraphes(x.contenu).map((p, k) => /^[-•]\s/.test(p) ? <p key={k} className="offre-puce">• {p.replace(/^[-•]\s*/, "")}</p> : <p key={k} className="lettre-par" style={{ marginTop: 6 }}>{p}</p>)}
                </section>
              ))}
              {c.offre_technique.plan_travail.length > 0 && (
                <section className="cv-bloc">
                  <h2>{c.langue === "en" ? "Work plan" : "Plan de travail et calendrier"}</h2>
                  <table className="of-table"><thead><tr><th>Activité</th><th>Livrable</th><th>Période</th></tr></thead>
                    <tbody>{c.offre_technique.plan_travail.map((r, i) => <tr key={i}><td>{r.activite}</td><td>{r.livrable}</td><td>{r.periode}</td></tr>)}</tbody>
                  </table>
                </section>
              )}
            </article>
          )}

          {c.offre_financiere && (
            <article className="rapport cv-feuille offre-feuille">
              <p className="offre-nom">{c.cv.nom}</p>
              <h1 className="offre-type">{c.langue === "en" ? "Financial proposal" : "Offre financière"}</h1>
              <OffreFinanciereEditable matchId={m.id} offre={c.offre_financiere} langue={c.langue === "en" ? "en" : "fr"} />
            </article>
          )}
          <p className="cand-pied">Documents préparés avec Libaku AI à partir de votre CV. Relisez-les et ajustez-les avant tout envoi.</p>
        </>
      )}
    </div>
  );
}
