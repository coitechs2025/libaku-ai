import type { Analyse } from "@/app/analyse";

export const VERDICTS: Record<string, { libelle: string; classe: string }> = {
  eligible: { libelle: "Éligible", classe: "v-ok" },
  partiel: { libelle: "Partiellement éligible", classe: "v-partiel" },
  non_eligible: { libelle: "Non éligible", classe: "v-non" },
  a_verifier: { libelle: "À vérifier", classe: "v-verifier" },
};
export const RECOMMANDATIONS: Record<string, string> = {
  go: "Répondre",
  go_sous_conditions: "Répondre sous conditions",
  no_go: "Ne pas répondre",
};
const STATUTS: Record<string, { libelle: string; classe: string }> = {
  conforme: { libelle: "Conforme", classe: "s-ok" },
  non_conforme: { libelle: "Non conforme", classe: "s-non" },
  a_verifier: { libelle: "À vérifier", classe: "s-verifier" },
};

// Affichage de l'analyse preliminaire (fiche et rapport imprimable).
export function AnalyseEligibilite({ a }: { a: Analyse }) {
  const v = VERDICTS[a.verdict] ?? VERDICTS.a_verifier;
  return (
    <div className="analyse">
      <div className="analyse-tete">
        <span className={`verdict ${v.classe}`}>{v.libelle}</span>
        <span className="analyse-score"><b>{a.score_eligibilite}</b>/100 d'éligibilité</span>
        <span className={`reco reco-${a.recommandation}`}>Recommandation : {RECOMMANDATIONS[a.recommandation] ?? "—"}</span>
      </div>
      <p className="analyse-synthese">{a.synthese}</p>

      <table className="criteres">
        <thead><tr><th>Critère</th><th>Exigence de l'annonce</th><th>Statut</th><th>Commentaire</th></tr></thead>
        <tbody>
          {a.criteres.map((c, i) => {
            const s = STATUTS[c.statut] ?? STATUTS.a_verifier;
            return (
              <tr key={i}>
                <td><b>{c.critere}</b></td>
                <td>{c.exigence || "—"}</td>
                <td><span className={`statut ${s.classe}`}>{s.libelle}</span></td>
                <td>{c.commentaire}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="analyse-colonnes">
        <div>
          <h4>Points forts</h4>
          <ul>{a.forces.length ? a.forces.map((f, i) => <li key={i}>{f}</li>) : <li>—</li>}</ul>
        </div>
        <div>
          <h4>Points d'attention</h4>
          <ul>{a.faiblesses.length ? a.faiblesses.map((f, i) => <li key={i}>{f}</li>) : <li>—</li>}</ul>
        </div>
      </div>
      {a.pieces_manquantes.length > 0 && (
        <div className="analyse-pieces">
          <h4>Pièces à réunir ou à renouveler</h4>
          <ul>{a.pieces_manquantes.map((p, i) => <li key={i}>{p}</li>)}</ul>
        </div>
      )}
    </div>
  );
}
