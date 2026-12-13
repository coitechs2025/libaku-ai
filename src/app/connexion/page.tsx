"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Logo } from "@/components/Logo";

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
    <main className="acces">
      <div className="contenu"><Logo /></div>
      <div className="acces-boite">
        <h1>Connexion</h1>
        <p className="intro">Pas de mot de passe : nous vous envoyons un lien sécurisé par e-mail.</p>
        {etat === "envoye" ? (
          <div className="carte">
            <h2 style={{ fontSize: 24 }}>Vérifiez votre boîte mail</h2>
            <p style={{ margin: "12px 0 0", color: "var(--texte-2)" }}>
              Un lien de connexion a été envoyé à <strong>{email}</strong>. Cliquez dessus pour
              ouvrir votre espace. Pensez à regarder dans les courriers indésirables.
            </p>
          </div>
        ) : (
          <form onSubmit={envoyer} className="carte" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div className="champ">
              <label htmlFor="email">Adresse e-mail professionnelle</label>
              <input id="email" type="email" required autoComplete="email" value={email}
                onChange={(e) => setEmail(e.target.value)} placeholder="nom@entreprise.cd" />
            </div>
            <button className="btn btn-foret" disabled={etat === "envoi"}>
              {etat === "envoi" ? "Envoi…" : "Recevoir le lien de connexion"}
            </button>
            {etat === "erreur" && <p className="erreur" style={{ margin: 0 }}>{message}</p>}
          </form>
        )}
      </div>
    </main>
  );
}
