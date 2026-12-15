import Link from "next/link";
import { redirect } from "next/navigation";
import { CoquilleApp } from "@/components/CoquilleApp";
import { createClient } from "@/lib/supabase/server";
import { organisationActive } from "@/lib/organisation";
import { mettreAJourSuivi } from "../actions";
import { joursRestants, libelleDelai, montant } from "@/lib/format";

export const metadata = { title: "Candidatures — Libaku AI" };

const COLONNES: [string, string][] = [
  ["a_etudier", "À étudier"],
  ["en_cours", "En préparation"],
  ["soumis", "Soumis"],
  ["gagne", "Gagné"],
  ["perdu", "Perdu"],
];

type Ligne = {
  id: string; score: number; status: string; is_favorite: boolean;
  opportunities: { title: string; title_fr: string | null; issuer: string | null; deadline: string | null; amount_min: number | null; amount_max: number | null; currency: string | null; amount_usd: number | null } | null;
};

const dateFr = (d: string) => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

// Suivi des candidatures (pipeline) + echeances a venir + pieces legales a renouveler.
export default async function Candidatures() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/connexion");
  const { active } = await organisationActive();
  if (!active) redirect("/demarrage");

  const [{ data: lignes }, { data: pieces }] = await Promise.all([
    supabase
      .from("matches")
      .select("id, score, status, is_favorite, opportunities(title, title_fr, issuer, deadline, amount_min, amount_max, currency, amount_usd)")
      .eq("organization_id", active.organization_id)
      .or("status.neq.a_etudier,is_favorite.eq.true")
      .neq("status", "ignore")
      .order("updated_at", { ascending: false })
      .limit(200),
    supabase
      .from("legal_info")
      .select("doc_type, label, number, expires_at")
      .eq("organization_id", active.organization_id)
      .not("expires_at", "is", null)
      .order("expires_at"),
  ]);
  const dossiers = ((lignes ?? []) as unknown as Ligne[]).filter((l) => l.opportunities);
  const parStatut = (s: string) => dossiers.filter((d) => d.status === s);
  const gagnes = parStatut("gagne").length, perdus = parStatut("perdu").length;
  const enJeu = dossiers
    .filter((d) => d.status === "en_cours" || d.status === "soumis")
    .reduce((t, d) => t + (d.opportunities?.amount_usd ?? 0), 0);

  const echeances = dossiers
    .filter((d) => ["a_etudier", "en_cours"].includes(d.status))
    .map((d) => ({ d, j: joursRestants(d.opportunities!.deadline) }))
    .filter((x) => x.j !== null && x.j >= 0 && x.j <= 30)
    .sort((a, b) => (a.j! - b.j!));
  const aRenouveler = (pieces ?? [])
    .map((p) => ({ p, j: joursRestants(p.expires_at as string) }))
    .filter((x) => x.j !== null && x.j <= 60);

  return (
    <CoquilleApp actif="candidatures">
      <p className="discret" style={{ margin: 0 }}>{active.nom}</p>
      <h1 style={{ fontSize: "clamp(28px, 3.4vw, 40px)", fontWeight: 800, marginTop: 6 }}>Candidatures</h1>
      <p style={{ margin: "10px 0 0", color: "var(--texte-2)", maxWidth: 640 }}>
        Les opportunités sauvegardées ou suivies, de l'étude à la décision. Changez l'étape d'un dossier depuis sa carte.
      </p>

      <div className="cand-chiffres">
        <div><strong>{dossiers.length}</strong><span>dossiers suivis</span></div>
        <div><strong>{parStatut("en_cours").length + parStatut("soumis").length}</strong><span>en préparation ou soumis</span></div>
        <div><strong>{enJeu ? `${Math.round(enJeu).toLocaleString("fr-FR")} $` : "—"}</strong><span>montant en jeu (USD)</span></div>
        <div><strong>{gagnes + perdus ? `${Math.round((gagnes / (gagnes + perdus)) * 100)} %` : "—"}</strong><span>taux de réussite</span></div>
      </div>

      {(echeances.length > 0 || aRenouveler.length > 0) && (
        <section className="cand-alertes">
          {echeances.length > 0 && (
            <div className="carte">
              <h2 style={{ fontSize: 18 }}>Échéances des 30 prochains jours</h2>
              <ul>
                {echeances.map(({ d, j }) => (
                  <li key={d.id}>
                    <Link href={`/opportunite/${d.id}`}>{d.opportunities!.title_fr ?? d.opportunities!.title}</Link>
                    <span className={j! <= 7 ? "urgent" : "discret"}>{libelleDelai(j)}</span>
                    <a href={`/opportunite/${d.id}/calendrier`} className="cand-ics">+ Calendrier</a>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {aRenouveler.length > 0 && (
            <div className="carte">
              <h2 style={{ fontSize: 18 }}>Pièces légales à renouveler</h2>
              <ul>
                {aRenouveler.map(({ p, j }) => (
                  <li key={`${p.doc_type}-${p.number}`}>
                    <span>{p.label ?? p.doc_type.toUpperCase()} {p.number ? `n° ${p.number}` : ""}</span>
                    <span className={j! <= 15 ? "urgent" : "discret"}>{j! < 0 ? "Expirée" : `Expire le ${dateFr(p.expires_at as string)}`}</span>
                  </li>
                ))}
              </ul>
              <Link href="/profil#registre" className="discret">Mettre à jour le registre</Link>
            </div>
          )}
        </section>
      )}

      {dossiers.length === 0 ? (
        <div className="carte" style={{ marginTop: 28 }}>
          <h2 style={{ fontSize: 20 }}>Aucun dossier suivi pour l'instant</h2>
          <p style={{ margin: "10px 0 0", color: "var(--texte-2)" }}>
            Sauvegardez une opportunité ou changez son suivi depuis sa fiche : elle apparaîtra ici.
          </p>
          <Link href="/tableau-de-bord" className="btn btn-foret" style={{ marginTop: 18 }}>Voir les opportunités</Link>
        </div>
      ) : (
        <div className="kanban">
          {COLONNES.map(([s, libelle]) => (
            <section key={s} className={`kanban-col k-${s}`} aria-label={libelle}>
              <h2>{libelle} <span>{parStatut(s).length}</span></h2>
              {parStatut(s).map((d) => {
                const o = d.opportunities!;
                const j = joursRestants(o.deadline);
                return (
                  <article key={d.id} className="kanban-carte">
                    <Link href={`/opportunite/${d.id}`} className="kanban-titre">{o.title_fr ?? o.title}</Link>
                    <p className="discret" style={{ margin: "6px 0 0", fontSize: 13 }}>{o.issuer ?? "Émetteur non précisé"}</p>
                    <div className="kanban-infos">
                      <span className="kanban-score">{d.score}</span>
                      <span className={j !== null && j >= 0 && j <= 7 ? "urgent" : undefined}>{o.deadline ? libelleDelai(j) : "Sans date"}</span>
                      {montant(o.amount_min, o.amount_max, o.currency) && <span>{montant(o.amount_min, o.amount_max, o.currency)}</span>}
                    </div>
                    <form action={mettreAJourSuivi} className="kanban-deplacer">
                      <input type="hidden" name="match_id" value={d.id} />
                      <input type="hidden" name="champ" value="status" />
                      <label className="visuellement-cache" htmlFor={`st-${d.id}`}>Étape</label>
                      <select id={`st-${d.id}`} name="valeur" defaultValue={d.status}>
                        {COLONNES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                        <option value="ignore">Retirer du suivi</option>
                      </select>
                      <button className="btn btn-blanc">OK</button>
                    </form>
                  </article>
                );
              })}
            </section>
          ))}
        </div>
      )}
    </CoquilleApp>
  );
}
