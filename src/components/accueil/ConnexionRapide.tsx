"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

// Formulaire de connexion affiche directement sur la page d'accueil.
export function ConnexionRapide({ connecte, nom }: { connecte: boolean; nom?: string | null }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [voir, setVoir] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");

  if (connecte) {
    return (
      <div className="lk-connexion">
        <p className="lk-connexion-sur">Bon retour{nom ? `, ${nom}` : ""}</p>
        <h2>Votre veille vous attend.</h2>
        <p className="lk-connexion-texte">Retrouvez vos opportunités, analyses et candidatures en cours.</p>
        <Link href="/tableau-de-bord" className="lk-btn lk-btn-primaire lk-connexion-bouton">Ouvrir mon tableau de bord</Link>
      </div>
    );
  }

  async function seConnecter(e: React.FormEvent) {
    e.preventDefault();
    setEnvoi(true);
    setErreur("");
    const { error } = await createClient().auth.signInWithPassword({ email: email.trim(), password: motDePasse });
    if (error) {
      setEnvoi(false);
      setErreur(
        error.message.includes("Invalid") ? "E-mail ou mot de passe incorrect."
          : error.message.includes("confirmed") ? "Confirmez d'abord votre adresse avec le lien reçu par e-mail."
          : "Connexion impossible pour le moment. Réessayez."
      );
      return;
    }
    router.push("/tableau-de-bord");
    router.refresh();
  }

  return (
    <form className="lk-connexion" onSubmit={seConnecter} aria-labelledby="titre-connexion">
      <p className="lk-connexion-sur">Espace membre</p>
      <h2 id="titre-connexion">Connexion</h2>
      <div className="lk-champ">
        <label htmlFor="lk-email">Adresse e-mail</label>
        <input id="lk-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nom@organisation.com" />
      </div>
      <div className="lk-champ">
        <label htmlFor="lk-mdp">Mot de passe</label>
        <div className="lk-mdp">
          <input id="lk-mdp" type={voir ? "text" : "password"} required autoComplete="current-password" value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} />
          <button type="button" onClick={() => setVoir(!voir)} aria-label={voir ? "Masquer le mot de passe" : "Afficher le mot de passe"}>{voir ? "Masquer" : "Afficher"}</button>
        </div>
      </div>
      <div className="lk-connexion-liens">
        <Link href="/mot-de-passe-oublie">Mot de passe oublié ?</Link>
        <Link href="/connexion">Lien par e-mail</Link>
      </div>
      {erreur && <p className="lk-connexion-erreur" role="alert">{erreur}</p>}
      <button className="lk-btn lk-btn-primaire lk-connexion-bouton" disabled={envoi}>{envoi ? "Connexion…" : "Se connecter"}</button>
      <p className="lk-connexion-pied">Nouveau sur LIBAKU AI ? <Link href="/inscription">Créer un compte</Link></p>
    </form>
  );
}
