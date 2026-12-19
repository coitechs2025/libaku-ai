import Link from "next/link";
import { SEUIL_CANDIDATURE } from "@/lib/candidature";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { matchVerrouille } from "@/lib/acces";
import { mettreAJourSuivi, signalerErreur } from "../../actions";
import { CoquilleApp } from "@/components/CoquilleApp";
import { IcoCalendrier, IcoExterne, IcoPlume, IcoRetour, IcoSignet } from "@/components/Icones";
import { FAMILLES, joursRestants, libelleDelai, montant } from "@/lib/format";
import { AnalyseEligibilite } from "@/components/AnalyseEligibilite";
import { BoutonAnalyse } from "@/components/BoutonAnalyse";
import { iaDisponible, MESSAGE_IA_PAUSE } from "@/lib/ia";
import type { Analyse } from "../../analyse";

type Fiche = {
  id: string;
  score: number;
  explanation: string | null;
  is_favorite: boolean;
  feedback: string | null;
  status: string;
  missing_documents: string[];
  score_details: { methode?: string; pertinence: number; experience?: number; eligibilite: number; faisabilite: number } | null;
  organizations: { name: string; org_type?: string | null; cv_updated_at?: string | null } | null;
  opportunities: {
    id: string;
    title: string;
    title_fr: string | null;
    attachments_read: number;
    issuer: string | null;
    family: string;
    opp_type: string | null;
    countries: string[];
    deadline: string | null;
    amount_min: number | null;
    amount_max: number | null;
    currency: string | null;
    cofinancing_pct: number | null;
    duration_months: number | null;
    is_consortium: boolean | null;
    is_dilutive: boolean | null;
    required_documents: string[];
    eligible_org_types: string[];
    summary_fr: string | null;
    url: string;
  } | null;
};

const sansAccent = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const SUIVI: [string, string][] = [
  ["a_etudier", "À étudier"],
  ["en_cours", "Dossier en cours"],
  ["soumis", "Soumis"],
  ["gagne", "Gagné"],
  ["perdu", "Perdu"],
];

export default async function FicheOpportunite({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/connexion");
  if (await matchVerrouille(supabase, id)) redirect("/abonnement");
  const iaActive = await iaDisponible();

  const { data } = await supabase
    .from("matches")
    .select(
      "id, score, explanation, is_favorite, feedback, status, missing_documents, score_details, organizations(name, org_type, cv_updated_at), opportunities(id, title, title_fr, attachments_read, issuer, family, opp_type, countries, deadline, amount_min, amount_max, currency, cofinancing_pct, duration_months, is_consortium, is_dilutive, required_documents, eligible_org_types, summary_fr, url)"
    )
    .eq("id", id)
    .maybeSingle();
  const f = data as unknown as Fiche | null;
  if (!f || !f.opportunities) notFound();
  const o = f.opportunities;
  const { data: ana } = await supabase
    .from("match_analyses")
    .select("analysis, created_at")
    .eq("match_id", f.id)
    .maybeSingle();
  const analyse = (ana?.analysis ?? null) as Analyse | null;

  const jours = joursRestants(o.deadline);
  const somme = montant(o.amount_min, o.amount_max, o.currency);
  const manquantes = f.missing_documents.map(sansAccent);
  const d = f.score_details;
  const jauges: [string, number, number][] = !d ? [] : d.methode === "tfidf-v2"
    ? [
        ["Pertinence thématique", d.pertinence, 45],
        ["Expérience prouvée (références)", d.experience ?? 0, 25],
        ["Éligibilité (pays, type, pièces)", d.eligibilite, 20],
        ["Faisabilité (délai, montant)", d.faisabilite, 10],
      ]
    : [
        ["Secteur et mots-clés", d.pertinence, 45],
        ["Éligibilité", d.eligibilite, 35],
        ["Faisabilité (montant, délai)", d.faisabilite, 20],
      ];

  const individu = f.organizations?.org_type === "consultant";
  const { data: dossier } = individu
    ? await supabase.from("match_candidatures").select("created_at").eq("match_id", f.id).maybeSingle()
    : { data: null };

  const champ = (libelle: string, valeur: string | null) => (
    <div><span>{libelle}</span><strong>{valeur ?? "Non précisé"}</strong></div>
  );

  return (
    <CoquilleApp actif="opportunites">
      <Link href="/tableau-de-bord" className="discret" style={{ display: "inline-flex", alignItems: "center", gap: 6, textDecoration: "none" }}>
        <IcoRetour /> Retour aux opportunités
      </Link>

      <div style={{ marginTop: 20 }}>
        <div className="opp-meta">
          <span className={`etiquette fam-${o.family}`}>{FAMILLES[o.family] ?? o.family}</span>
          <span className="discret">{[o.issuer, o.opp_type].filter(Boolean).join(" · ")}</span>
          {o.family === "innovation" && o.is_dilutive === false && <span className="puce">Sans prise de participation</span>}
        </div>
        <h1 style={{ marginTop: 16, fontSize: "clamp(30px, 4vw, 44px)", fontWeight: 800, maxWidth: 900 }}>{o.title_fr ?? o.title}</h1>
        {o.title_fr && o.title_fr !== o.title && <p className="discret" style={{ margin: "8px 0 0" }}>Titre d'origine : {o.title}</p>}
        {o.attachments_read > 0 && <p className="discret" style={{ margin: "6px 0 0" }}>Fiche complétée par la lecture de {o.attachments_read} pièce{o.attachments_read > 1 ? "s" : ""} jointe{o.attachments_read > 1 ? "s" : ""} (PDF).</p>}
      </div>

      <div className="fiche">
        <div className="fiche-gauche">
          {o.summary_fr && (
            <section className="carte">
              <h2 style={{ fontSize: 20 }}>Résumé</h2>
              <p style={{ margin: "12px 0 0", fontSize: 16, lineHeight: 1.7, color: "var(--texte-2)" }}>{o.summary_fr}</p>
            </section>
          )}

          <section className="carte" id="analyse">
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
              <div>
                <h2 style={{ fontSize: 20 }}>Analyse préliminaire d'éligibilité</h2>
                <p className="discret" style={{ margin: "6px 0 0" }}>
                  {analyse
                    ? `Réalisée le ${new Date(ana!.created_at).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })} à partir de votre profil, vos références et votre registre légal.`
                    : "L'IA compare l'annonce à votre profil, vos références et votre registre légal, critère par critère."}
                </p>
              </div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                {analyse && <Link href={`/opportunite/${f.id}/rapport`} className="btn btn-foret">Voir le rapport</Link>}
                {iaActive ? <BoutonAnalyse matchId={f.id} relance={!!analyse} /> : <p className="ia-pause">{MESSAGE_IA_PAUSE}</p>}
              </div>
            </div>
            {analyse && <div style={{ marginTop: 20 }}><AnalyseEligibilite a={analyse} /></div>}
          </section>

          <section className="carte">
            <h2 style={{ fontSize: 20 }}>L'essentiel</h2>
            <div className="essentiel">
              <div>
                <span>Date limite</span>
                <strong style={{ color: jours !== null && jours <= 7 ? "var(--urgent)" : undefined }}>
                  {o.deadline ? new Date(o.deadline).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "Non précisée"}
                </strong>
                <span>{libelleDelai(jours)}</span>
              </div>
              {champ("Montant", somme)}
              {champ("Cofinancement exigé", o.cofinancing_pct != null ? `${o.cofinancing_pct} %` : null)}
              {champ("Durée", o.duration_months ? `${o.duration_months} mois` : null)}
              {champ("Pays", o.countries.length ? o.countries.join(", ") : null)}
              {champ("Consortium", o.is_consortium == null ? null : o.is_consortium ? "Accepté" : "Non")}
              {champ("Qui peut postuler", o.eligible_org_types.length ? o.eligible_org_types.join(", ") : null)}
            </div>
          </section>

          <section className="carte">
            <h2 style={{ fontSize: 20 }}>Documents exigés</h2>
            <p className="discret" style={{ margin: "6px 0 0" }}>Comparés à votre registre de documents légaux.</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 18 }}>
              {o.required_documents.length === 0 && <p className="discret" style={{ margin: 0 }}>L'annonce ne liste pas de documents. Vérifiez l'annonce officielle.</p>}
              {o.required_documents.map((doc) => {
                const n = sansAccent(doc);
                const manque = manquantes.some((m) => n.includes(m));
                return (
                  <div key={doc} className={manque ? "piece manque" : "piece"}>
                    <span>{doc}</span>
                    <b>{manque ? "Absent ou expiré dans votre registre" : "À joindre au dossier"}</b>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        <aside className="fiche-droite">
          <div className="bloc-score">
            <div style={{ fontSize: 14, color: "var(--menthe)" }}>Score Libaku pour {f.organizations?.name ?? "votre organisation"}</div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 6, marginTop: 8 }}>
              <span className="grand">{f.score}</span><span style={{ fontSize: 20, color: "var(--menthe)" }}>/100</span>
            </div>
            {jauges.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 24 }}>
                {jauges.map(([nom, v, max]) => (
                  <div key={nom}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}><span>{nom}</span><b>{v} / {max}</b></div>
                    <div className="jauge"><i style={{ width: `${Math.round((v / max) * 100)}%` }} /></div>
                  </div>
                ))}
              </div>
            )}
            {f.explanation && <p style={{ margin: "20px 0 0", fontSize: 14, lineHeight: 1.6, color: "var(--menthe)" }}>Pourquoi : {f.explanation}</p>}
            <Link href="/methode-score" style={{ display: "inline-block", marginTop: 12, fontSize: 13, color: "var(--ambre)" }}>Comment ce score est calculé</Link>
          </div>

          {individu && f.score >= SEUIL_CANDIDATURE && (
            <div className="carte cand-carte">
              <span className="cand-badge">Nouveau · offert pendant le pilote</span>
              <h3>{dossier ? "Votre dossier de candidature est prêt" : "Postulez avec un CV taillé pour cette offre"}</h3>
              <p>{dossier
                ? "Les pièces demandées par l'annonce sont prêtes : relisez, téléchargez en Word ou en PDF, et envoyez."
                : "Libaku repère les pièces exigées (CV seul, CV et lettre, ou offre technique et financière) et les prépare à partir de votre vrai parcours."}</p>
              <Link href={`/opportunite/${f.id}/candidature`} className="btn btn-ambre">{dossier ? "Ouvrir mon dossier" : "Préparer mon dossier de candidature"}</Link>
              {!f.organizations?.cv_updated_at && <small>Ajoutez d'abord votre CV dans <Link href="/profil">Mon profil</Link>.</small>}
            </div>
          )}

          <div className="carte" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 12 }}>
            <a href={o.url} target="_blank" rel="noopener noreferrer" className="btn btn-ambre">Voir l'annonce officielle <IcoExterne /></a>
            {individu
              ? <Link href={`/opportunite/${f.id}/candidature`} className="btn btn-foret"><IcoPlume />Mon dossier de candidature</Link>
              : <Link href={`/opportunite/${f.id}/redaction`} className="btn btn-foret"><IcoPlume />Préparer ma réponse</Link>}
            {o.deadline && (
              <a href={`/opportunite/${f.id}/calendrier`} className="btn btn-blanc"><IcoCalendrier />Ajouter à mon calendrier</a>
            )}
            {o.deadline && <p className="discret" style={{ margin: "-4px 0 0", fontSize: 12.5, textAlign: "center" }}>Rappels automatiques à J-14, J-7 et J-2.</p>}
            <form action={mettreAJourSuivi} style={{ display: "flex" }}>
              <input type="hidden" name="match_id" value={f.id} />
              <input type="hidden" name="champ" value="favori" />
              <input type="hidden" name="valeur" value={String(!f.is_favorite)} />
              <button className="btn btn-foret" style={{ flex: 1 }}><IcoSignet plein={f.is_favorite} />{f.is_favorite ? "Sauvegardée" : "Sauvegarder"}</button>
            </form>
            <form action={mettreAJourSuivi} className="champ">
              <input type="hidden" name="match_id" value={f.id} />
              <input type="hidden" name="champ" value="status" />
              <label htmlFor="statut">Suivi du dossier</label>
              <div style={{ display: "flex", gap: 8 }}>
                <select id="statut" name="valeur" defaultValue={f.status}>
                  {SUIVI.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
                <button className="btn btn-blanc">OK</button>
              </div>
            </form>
            <div style={{ display: "flex", gap: 10 }}>
              {([["pertinent", "Pertinent"], ["pas_pertinent", "Pas pertinent"]] as const).map(([v, l]) => (
                <form key={v} action={mettreAJourSuivi} style={{ flex: 1, display: "flex" }}>
                  <input type="hidden" name="match_id" value={f.id} />
                  <input type="hidden" name="champ" value="feedback" />
                  <input type="hidden" name="valeur" value={v} />
                  <button className="btn btn-blanc" aria-pressed={f.feedback === v} style={{ flex: 1, fontSize: 14, borderColor: f.feedback === v ? "var(--vert)" : undefined, color: f.feedback === v ? "var(--vert)" : undefined }}>{l}</button>
                </form>
              ))}
            </div>
            <form action={signalerErreur} style={{ textAlign: "center" }}>
              <input type="hidden" name="opportunity_id" value={o.id} />
              <input type="hidden" name="reason" value="autre" />
              <button style={{ background: "none", border: 0, color: "var(--gris)", fontSize: 13, textDecoration: "underline" }}>Signaler une erreur dans cette fiche</button>
            </form>
          </div>
        </aside>
      </div>
    </CoquilleApp>
  );
}
