"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

// Connexion sans mot de passe : l'utilisateur recoit un lien par email.
export default function Connexion() {
  const [email, setEmail] = useState("");
  const [etat, setEtat] = useState<"saisie" | "envoi" | "envoye" | "erreur">("saisie");
  const [message, setMessage] = useState("");

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    setEtat("envoi");
    const supabase = createClient();
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? window.location.origin;
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${siteUrl}/auth/callback` },
    });
    if (error) {
      setEtat("erreur");
      setMessage(error.message);
    } else {
      setEtat("envoye");
    }
  }

  return (
    <main className="conteneur" style={{ maxWidth: 480 }}>
      <h1>Connexion</h1>
      {etat === "envoye" ? (
        <div className="carte">
          Un lien de connexion a été envoyé à <strong>{email}</strong>. Ouvrez votre boîte
          mail et cliquez sur le lien.
        </div>
      ) : (
        <form onSubmit={envoyer} className="carte">
          <label htmlFor="email">Votre adresse email professionnelle</label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nom@entreprise.cd"
          />
          <p className="discret">Pas de mot de passe : nous vous envoyons un lien sécurisé.</p>
          <button className="bouton" disabled={etat === "envoi"}>
            {etat === "envoi" ? "Envoi..." : "Recevoir le lien"}
          </button>
          {etat === "erreur" && <p className="erreur">{message}</p>}
        </form>
      )}
    </main>
  );
}
