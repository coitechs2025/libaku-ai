"use client";

import { useState, useTransition } from "react";
import { genererAdresseSms } from "@/app/paiement";

// Affiche une seule fois l'adresse secrete de transfert des SMS (a coller dans l'application Android).
export function AdresseSms({ dejaConfiguree }: { dejaConfiguree: boolean }) {
  const [url, setUrl] = useState("");
  const [erreur, setErreur] = useState("");
  const [enCours, demarrer] = useTransition();
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <button
        type="button"
        className="btn btn-foret"
        disabled={enCours}
        onClick={() => {
          if (dejaConfiguree && !confirm("Une adresse existe déjà. En générer une nouvelle désactive l'ancienne. Continuer ?")) return;
          demarrer(async () => {
            const r = await genererAdresseSms();
            if (r.erreur) setErreur(r.erreur); else setUrl(r.url ?? "");
          });
        }}
      >
        {dejaConfiguree ? "Générer une nouvelle adresse" : "Générer l'adresse de transfert"}
      </button>
      {url && (
        <>
          <code style={{ wordBreak: "break-all", padding: 12, borderRadius: 10, background: "var(--fond-2)", fontSize: 13 }}>{url}</code>
          <button type="button" className="btn btn-blanc" onClick={() => navigator.clipboard.writeText(url)}>Copier l'adresse</button>
          <small className="discret">Elle ne sera plus affichée : collez-la maintenant dans l'application de transfert de SMS.</small>
        </>
      )}
      {erreur && <span className="erreur">{erreur}</span>}
    </div>
  );
}
