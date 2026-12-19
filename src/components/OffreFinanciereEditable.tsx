"use client";

import { useMemo, useState } from "react";
import { montantFr, totalLigne, type OffreFinanciere } from "@/lib/candidature";

// Tableau de l'offre financiere : l'expert saisit ses prix (taux journalier...), les totaux se calculent.
export function OffreFinanciereEditable({ matchId, offre, langue }: { matchId: string; offre: OffreFinanciere; langue: "fr" | "en" }) {
  const [prix, setPrix] = useState<(number | null)[]>(offre.lignes.map((l) => l.prix_unitaire));
  const totaux = offre.lignes.map((l, i) => totalLigne(l, prix[i]));
  const complet = totaux.every((t) => t != null);
  const total = totaux.reduce<number>((s, t) => s + (t ?? 0), 0);
  const lien = useMemo(() => `/opportunite/${matchId}/candidature/word?doc=financiere&prix=${encodeURIComponent(prix.map((p) => (p == null ? "" : String(p))).join(","))}`, [matchId, prix]);
  return (
    <>
      <div className="of-table-scroll">
        <table className="of-table">
          <thead><tr><th>Rubrique</th><th>Désignation</th><th>Unité</th><th>Qté</th><th>Prix unitaire ({offre.devise})</th><th>Total</th></tr></thead>
          <tbody>
            {offre.lignes.map((l, i) => (
              <tr key={i}>
                <td>{l.rubrique}</td>
                <td>{l.designation}{l.commentaire && <small>{l.commentaire}</small>}</td>
                <td>{l.unite}</td>
                <td className="num">{montantFr(Number(l.quantite) || 0)}</td>
                <td className="num">
                  <input type="number" min={0} step="any" inputMode="decimal" placeholder="À saisir" value={prix[i] ?? ""}
                    onChange={(e) => { const v = e.target.value === "" ? null : Number(e.target.value); setPrix(prix.map((p, k) => (k === i ? v : p))); }} />
                </td>
                <td className="num">{totaux[i] == null ? "—" : montantFr(totaux[i]!)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot><tr><td colSpan={5}>{langue === "en" ? "TOTAL (all inclusive)" : "TOTAL (tout compris)"}</td><td className="num">{complet ? `${montantFr(total)} ${offre.devise}` : "À compléter"}</td></tr></tfoot>
        </table>
      </div>
      {offre.notes.length > 0 && <ul className="of-notes">{offre.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>}
      <p className="of-actions">
        <a className="btn btn-foret" href={lien}>Offre financière en Word</a>
        {!complet && <span className="discret">Saisissez vos prix (taux journalier, frais) : ils seront repris dans le fichier Word.</span>}
      </p>
    </>
  );
}
