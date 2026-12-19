"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { genererCandidature } from "@/app/candidature";
import { LANGUES_DOCUMENTS, type Pieces } from "@/lib/candidature";

const ETAPES = ["Lecture de l'annonce et des termes de référence…", "Repérage des exigences décisives…", "Recherche des preuves dans votre CV…", "Réécriture de votre CV pour cette offre…", "Rédaction des pièces demandées…", "Mise en page finale…"];

// Choix des pieces a produire (pre-coche d'apres l'annonce), puis generation du dossier.
export function BoutonCandidature({ matchId, detection, langueProfil = "auto", relance = false }: { matchId: string; detection: Pieces; langueProfil?: string; relance?: boolean }) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [erreur, setErreur] = useState("");
  const [etape, setEtape] = useState(0);
  const [choix, setChoix] = useState<Pieces>(detection);
  const [langue, setLangue] = useState(langueProfil || "auto");
  useEffect(() => {
    if (!enCours) { setEtape(0); return; }
    const t = setInterval(() => setEtape((e) => Math.min(e + 1, ETAPES.length - 1)), 10000);
    return () => clearInterval(t);
  }, [enCours]);
  const coche = (k: "lettre" | "offre_technique" | "offre_financiere", libelle: string, detail: string) => (
    <label className={`cand-piece${choix[k] ? " actif" : ""}`}>
      <input type="checkbox" checked={choix[k]} disabled={enCours} onChange={(e) => setChoix({ ...choix, [k]: e.target.checked })} />
      <span><b>{libelle}</b><small>{detail}</small></span>
    </label>
  );
  return (
    <div className="cand-choix">
      <p className="cand-choix-titre">Pièces à préparer</p>
      <div className="cand-pieces">
        <label className="cand-piece actif fixe"><input type="checkbox" checked disabled /><span><b>CV adapté à l'offre</b><small>Toujours inclus</small></span></label>
        {coche("lettre", "Lettre de motivation", "Si l'annonce la demande")}
        {coche("offre_technique", "Offre technique", "Compréhension, méthodologie, plan de travail")}
        {coche("offre_financiere", "Offre financière", "Honoraires et frais, à chiffrer")}
      </div>
      {choix.offre_technique && (
        <label className="cand-pages">Offre technique limitée à
          <input type="number" min={1} max={15} value={choix.pages} disabled={enCours} onChange={(e) => setChoix({ ...choix, pages: Number(e.target.value) || 5 })} /> pages
        </label>
      )}
      <label className="cand-pages">Langue des documents
        <select value={langue} disabled={enCours} onChange={(e) => setLangue(e.target.value)} style={{ padding: "6px 8px", border: "1px solid var(--bord)", borderRadius: 8, fontSize: 14 }}>
          {LANGUES_DOCUMENTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      <button
        type="button"
        className={relance ? "btn btn-blanc" : "btn btn-ambre"}
        disabled={enCours}
        onClick={() => demarrer(async () => {
          setErreur("");
          const r = await genererCandidature(matchId, choix, langue);
          if (r.erreur) setErreur(r.erreur);
          else router.refresh();
        })}
      >
        {enCours ? ETAPES[etape] : relance ? "Régénérer le dossier" : "Préparer mon dossier"}
      </button>
      {enCours && <span className="discret" style={{ fontSize: 13 }}>Environ une minute : ne fermez pas la page.</span>}
      {erreur && <span className="erreur" style={{ fontSize: 14 }}>{erreur}</span>}
    </div>
  );
}
