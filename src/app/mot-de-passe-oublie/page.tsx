"use client";

import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { normaliserEmail } from "@/lib/email";
import { Logo } from "@/components/Logo";
import { SceneAnimee } from "@/components/SceneAnimee";

export default function MotDePasseOublie() {
  const [email, setEmail] = useState("");
  const [etat, setEtat] = useState<"saisie" | "envoi" | "envoye" | "erreur">("saisie");
  const [message, setMessage] = useState("");

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    setEtat("envoi");
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? window.location.origin;
    const { error } = await createClient().auth.resetPasswordForEmail(normaliserEmail(email), {
      redirectTo: `${siteUrl}/auth/callback?next=/nouveau-mot-de-passe`,
    });
    if (error) { setEtat("erreur"); setMessage(error.message); } else setEtat("envoye");
  }

  return (
    <main className="acces">
      <SceneAnimee className="scene" intensite={0.7} />
      <div className="contenu"><Logo /></div>
      <div className="acces-boite">
        <h1>Mot de passe oublié</h1>
        <p className="intro">Nous vous envoyons un lien pour en choisir un nouveau.</p>
        {etat === "envoye" ? (
          <div className="carte"><p style={{ margin: 0 }}>Si un compte existe pour <strong>{email}</strong>, un lien vient d'être envoyé.</p></div>
        ) : (
          <form onSubmit={envoyer} className="carte" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div className="champ"><label htmlFor="email">Adresse e-mail</label><input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            <button className="btn btn-foret" disabled={etat === "envoi"}>{etat === "envoi" ? "Envoi…" : "Envoyer le lien"}</button>
            {etat === "erreur" && <p className="erreur" style={{ margin: 0 }}>{message}</p>}
            <p className="discret" style={{ margin: 0, textAlign: "center" }}><Link href="/connexion">Retour à la connexion</Link></p>
          </form>
        )}
      </div>
    </main>
  );
}
