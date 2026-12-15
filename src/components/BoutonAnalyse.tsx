"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { analyserEligibilite } from "@/app/analyse";

export function BoutonAnalyse({ matchId, relance = false }: { matchId: string; relance?: boolean }) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [erreur, setErreur] = useState("");
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <button
        type="button"
        className={relance ? "btn btn-blanc" : "btn btn-ambre"}
        disabled={enCours}
        onClick={() => demarrer(async () => {
          setErreur("");
          const r = await analyserEligibilite(matchId);
          if (r.erreur) setErreur(r.erreur);
          else router.refresh();
        })}
      >
        {enCours ? "Analyse en cours… (environ 20 secondes)" : relance ? "Relancer l'analyse" : "Lancer l'analyse d'éligibilité"}
      </button>
      {erreur && <span className="erreur" style={{ fontSize: 14 }}>{erreur}</span>}
    </div>
  );
}
