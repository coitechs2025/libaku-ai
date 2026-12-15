"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Logo } from "@/components/Logo";
import { SceneAnimee } from "@/components/SceneAnimee";

// Connexion par mot de passe, ou par lien envoye par e-mail.
export default function Connexion() {
  const router = useRouter();
  const [mode, setMode] = useState<"mot_de_passe" | "lien">("mot_de_passe");
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [etat, setEtat] = useState<"saisie" | "envoi" | "envoye" | "erreur">("saisie");
  const [message, setMessage] = useState("");

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    setEtat("envoi");
    const supabase = createClient();
    if (mode === "mot_de_passe") {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: motDePasse });
      if (error) {
        setEtat("erreur");
        setMessage(error.message.includes("Invalid") ? "E-mail ou mot de passe incorrect." : error.message.includes("confirmed") ? "Confirmez d'abord votre adresse avec le lien reçu par e-mail." : error.message);
        return;
      }
      router.push("/tableau-de-bord");
      router.refresh();
      return;
    }
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? window.location.origin;
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${siteUrl}/auth/callback`, shouldCreateUser: false },
    });
    if (error) {
      setEtat("erreur");
      setMessage(error.message.includes("not found") || error.message.includes("Signups") ? "Aucun compte avec cette adresse. Créez d'abord un compte." : error.message);
    } else {
      setEtat("envoye");
    }
  }

  return (
    <main className="acces">
      <SceneAnimee className="scene" intensite={0.7} />
      <div className="contenu"><Logo /></div>
      <div className="acces-boite">
        <h1>Connexion</h1>
        <p className="intro">Pas encore de compte ? <Link href="/inscription" style={{ color: "var(--ambre)", fontWeight: 600 }}>Créer le compte de votre organisation</Link></p>
        {etat === "envoye" ? (
          <div className="carte">
            <h2 style={{ fontSize: 24 }}>Vérifiez votre boîte mail</h2>
            <p style={{ margin: "12px 0 0", color: "var(--texte-2)" }}>
              Un lien de connexion a été envoyé à <strong>{email}</strong>. Pensez à regarder dans les courriers indésirables.
            </p>
          </div>
        ) : (
          <form onSubmit={envoyer} className="carte" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div className="champ">
              <label htmlFor="email">Adresse e-mail</label>
              <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nom@entreprise.cd" />
            </div>
            {mode === "mot_de_passe" && (
              <div className="champ">
                <label htmlFor="mdp">Mot de passe</label>
                <input id="mdp" type="password" required autoComplete="current-password" value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} />
                <small><Link href="/mot-de-passe-oublie">Mot de passe oublié ?</Link></small>
              </div>
            )}
            <button className="btn btn-foret" disabled={etat === "envoi"}>
              {etat === "envoi" ? "Patientez…" : mode === "mot_de_passe" ? "Se connecter" : "Recevoir un lien de connexion"}
            </button>
            {etat === "erreur" && <p className="erreur" style={{ margin: 0 }}>{message}</p>}
            <button type="button" onClick={() => { setMode(mode === "lien" ? "mot_de_passe" : "lien"); setEtat("saisie"); }}
              style={{ background: "none", border: 0, color: "var(--vert)", fontSize: 14, textDecoration: "underline" }}>
              {mode === "lien" ? "Se connecter avec un mot de passe" : "Recevoir plutôt un lien par e-mail"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
