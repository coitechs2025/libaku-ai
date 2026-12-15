"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { genererBrouillon } from "@/app/redaction";

export function BoutonRedaction({ matchId, relance = false }: { matchId: string; relance?: boolean }) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [erreur, setErreur] = useState("");
  return (
    <span style={{ display: "inline-flex", flexDirection: "column", gap: 6 }}>
      <button
        type="button"
        className={relance ? "btn btn-blanc" : "btn btn-ambre"}
        disabled={enCours}
        onClick={() => demarrer(async () => {
          setErreur("");
          const r = await genererBrouillon(matchId);
          if (r.erreur) setErreur(r.erreur);
          else router.refresh();
        })}
      >
        {enCours ? "Rédaction en cours… (environ 40 secondes)" : relance ? "Régénérer le brouillon" : "Rédiger le premier jet"}
      </button>
      {erreur && <span className="erreur" style={{ fontSize: 14 }}>{erreur}</span>}
    </span>
  );
}
