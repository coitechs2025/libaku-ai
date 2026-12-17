"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { normaliserEmail } from "@/lib/email";

// Seul formulaire de connexion de la plateforme (page d'accueil) :
// mot de passe, ou lien de connexion recu par e-mail.
export function ConnexionRapide({ connecte, nom, suite, focus }: { connecte: boolean; nom?: string | null; suite?: string; focus?: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [voir, setVoir] = useState(false);
  const [modeLien, setModeLien] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");
  const [lienEnvoye, setLienEnvoye] = useState(false);
  const champ = useRef<HTMLInputElement>(null);
  // Destination apres connexion : uniquement une page interne.
  const destination = suite && suite.startsWith("/") && !suite.startsWith("//") ? suite : "/tableau-de-bord";

  useEffect(() => {
    if (focus && !connecte) {
      document.getElementById("connexion")?.scrollIntoView({ behavior: "smooth", block: "center" });
      champ.current?.focus({ preventScroll: true });
    }
  }, [focus, connecte]);

  if (connecte) {
    return (
      <div className="lk-connexion" id="connexion">
        <p className="lk-connexion-sur">Bon retour{nom ? `, ${nom}` : ""}</p>
        <h2>Votre veille vous attend.</h2>
        <p className="lk-connexion-texte">Retrouvez vos opportunités, analyses et candidatures en cours.</p>
        <Link href="/tableau-de-bord" className="lk-btn lk-btn-primaire lk-connexion-bouton">Ouvrir mon tableau de bord</Link>
      </div>
    );
  }

  async function valider(e: React.FormEvent) {
    e.preventDefault();
    setEnvoi(true);
    setErreur("");
    const supabase = createClient();
    if (modeLien) {
      const site = process.env.NEXT_PUBLIC_SITE_URL ?? window.location.origin;
      const { error } = await supabase.auth.signInWithOtp({
        email: normaliserEmail(email),
        options: { emailRedirectTo: `${site}/auth/callback?next=${encodeURIComponent(destination)}`, shouldCreateUser: false },
      });
      setEnvoi(false);
      if (error) setErreur(/not found|Signups/i.test(error.message) ? "Aucun compte avec cette adresse. Créez d'abord un compte." : "Envoi impossible pour le moment. Réessayez.");
      else setLienEnvoye(true);
      return;
    }
    const { error } = await supabase.auth.signInWithPassword({ email: normaliserEmail(email), password: motDePasse });
    if (error) {
      setEnvoi(false);
      setErreur(
        error.message.includes("Invalid") ? "E-mail ou mot de passe incorrect."
          : error.message.includes("confirmed") ? "Confirmez d'abord votre adresse avec le lien reçu par e-mail."
          : "Connexion impossible pour le moment. Réessayez."
      );
      return;
    }
    // Navigation complete : les cookies de session sont bien pris en compte par le serveur.
    window.location.assign(destination);
    router.refresh();
  }

  return (
    <form className="lk-connexion" id="connexion" onSubmit={valider} aria-labelledby="titre-connexion">
      <p className="lk-connexion-sur">Espace membre</p>
      <h2 id="titre-connexion">Connexion</h2>
      {suite && <p className="lk-connexion-texte" style={{ fontSize: 14 }}>Connectez-vous pour accéder à cette page.</p>}
      <div className="lk-champ">
        <label htmlFor="lk-email">Adresse e-mail</label>
        <input ref={champ} id="lk-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nom@organisation.com" />
      </div>
      {!modeLien && (
        <div className="lk-champ">
          <label htmlFor="lk-mdp">Mot de passe</label>
          <div className="lk-mdp">
            <input id="lk-mdp" type={voir ? "text" : "password"} required autoComplete="current-password" value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} />
            <button type="button" onClick={() => setVoir(!voir)} aria-label={voir ? "Masquer le mot de passe" : "Afficher le mot de passe"}>{voir ? "Masquer" : "Afficher"}</button>
          </div>
        </div>
      )}
      <div className="lk-connexion-liens">
        <Link href="/mot-de-passe-oublie">Mot de passe oublié ?</Link>
        <button type="button" className="lk-lien-bouton" onClick={() => { setModeLien(!modeLien); setErreur(""); setLienEnvoye(false); }}>
          {modeLien ? "Utiliser mon mot de passe" : "Recevoir un lien par e-mail"}
        </button>
      </div>
      {erreur && <p className="lk-connexion-erreur" role="alert">{erreur}</p>}
      {lienEnvoye && <p className="lk-connexion-ok" role="status">Lien envoyé. Ouvrez votre boîte e-mail et cliquez sur le lien pour vous connecter.</p>}
      <button className="lk-btn lk-btn-primaire lk-connexion-bouton" disabled={envoi}>
        {envoi ? (modeLien ? "Envoi…" : "Connexion…") : modeLien ? "Recevoir le lien" : "Se connecter"}
      </button>
      <p className="lk-connexion-pied">Nouveau sur LIBAKU AI ? <Link href="/inscription">Créer un compte</Link></p>
    </form>
  );
}
