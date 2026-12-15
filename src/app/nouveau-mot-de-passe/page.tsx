"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Logo } from "@/components/Logo";
import { SceneAnimee } from "@/components/SceneAnimee";

export default function NouveauMotDePasse() {
  const router = useRouter();
  const [etat, setEtat] = useState<"saisie" | "envoi" | "erreur">("saisie");
  const [message, setMessage] = useState("");

  async function enregistrer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const mdp = String(f.get("mdp"));
    if (mdp !== String(f.get("confirmation"))) { setEtat("erreur"); setMessage("Les deux mots de passe ne sont pas identiques."); return; }
    setEtat("envoi");
    const { error } = await createClient().auth.updateUser({ password: mdp });
    if (error) { setEtat("erreur"); setMessage(error.message); return; }
    router.push("/tableau-de-bord");
  }

  return (
    <main className="acces">
      <SceneAnimee className="scene" intensite={0.7} />
      <div className="contenu"><Logo /></div>
      <div className="acces-boite">
        <h1>Nouveau mot de passe</h1>
        <p className="intro">Choisissez un mot de passe d'au moins 8 caractères.</p>
        <form onSubmit={enregistrer} className="carte" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div className="champ"><label htmlFor="mdp">Nouveau mot de passe</label><input id="mdp" name="mdp" type="password" required minLength={8} autoComplete="new-password" /></div>
          <div className="champ"><label htmlFor="confirmation">Confirmer</label><input id="confirmation" name="confirmation" type="password" required minLength={8} autoComplete="new-password" /></div>
          <button className="btn btn-foret" disabled={etat === "envoi"}>{etat === "envoi" ? "Enregistrement…" : "Enregistrer"}</button>
          {etat === "erreur" && <p className="erreur" style={{ margin: 0 }}>{message}</p>}
        </form>
      </div>
    </main>
  );
}
