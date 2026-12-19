"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { genererCandidature } from "@/app/candidature";

const ETAPES = ["Lecture de l'annonce et des termes de référence…", "Repérage des exigences décisives…", "Recherche des preuves dans votre CV…", "Réécriture de votre CV pour cette offre…", "Rédaction de la lettre de motivation…", "Mise en page finale…"];

export function BoutonCandidature({ matchId, relance = false }: { matchId: string; relance?: boolean }) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [erreur, setErreur] = useState("");
  const [etape, setEtape] = useState(0);
  useEffect(() => {
    if (!enCours) { setEtape(0); return; }
    const t = setInterval(() => setEtape((e) => Math.min(e + 1, ETAPES.length - 1)), 9000);
    return () => clearInterval(t);
  }, [enCours]);
  return (
    <span style={{ display: "inline-flex", flexDirection: "column", gap: 6 }}>
      <button
        type="button"
        className={relance ? "btn btn-blanc" : "btn btn-ambre"}
        disabled={enCours}
        onClick={() => demarrer(async () => {
          setErreur("");
          const r = await genererCandidature(matchId);
          if (r.erreur) setErreur(r.erreur);
          else router.refresh();
        })}
      >
        {enCours ? ETAPES[etape] : relance ? "Régénérer le dossier" : "Préparer mon CV et ma lettre"}
      </button>
      {enCours && <span className="discret" style={{ fontSize: 13 }}>Environ une minute : ne fermez pas la page.</span>}
      {erreur && <span className="erreur" style={{ fontSize: 14 }}>{erreur}</span>}
    </span>
  );
}
