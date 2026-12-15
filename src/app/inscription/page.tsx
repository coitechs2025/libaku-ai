"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Logo } from "@/components/Logo";
import { SceneAnimee } from "@/components/SceneAnimee";

// Creation d'un compte par l'entreprise elle-meme : e-mail + mot de passe.
export default function Inscription() {
  const router = useRouter();
  const [etat, setEtat] = useState<"saisie" | "envoi" | "confirmer" | "erreur">("saisie");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");

  async function creer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const motDePasse = String(f.get("mot_de_passe"));
    if (motDePasse !== String(f.get("confirmation"))) {
      setEtat("erreur");
      setMessage("Les deux mots de passe ne sont pas identiques.");
      return;
    }
    setEtat("envoi");
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? window.location.origin;
    const { data, error } = await createClient().auth.signUp({
      email: email.trim(),
      password: motDePasse,
      options: {
        emailRedirectTo: `${siteUrl}/auth/callback`,
        data: {
          full_name: String(f.get("nom_membre") ?? "").trim(),
          org_name: String(f.get("organisation") ?? "").trim(),
        },
      },
    });
    if (error) {
      setEtat("erreur");
      setMessage(error.message.includes("already") ? "Un compte existe déjà avec cette adresse. Connectez-vous." : error.message);
      return;
    }
    if (data.session) router.push("/demarrage");
    else setEtat("confirmer");
  }

  return (
    <main className="acces">
      <SceneAnimee className="scene" intensite={0.7} />
      <div className="contenu"><Logo /></div>
      <div className="acces-boite">
        <h1>Créer le compte de votre organisation</h1>
        <p className="intro">Une fois le compte créé, vous avez accès à toutes les fonctions : opportunités, scores, alertes et registre légal.</p>
        {etat === "confirmer" ? (
          <div className="carte">
            <h2 style={{ fontSize: 24 }}>Confirmez votre adresse e-mail</h2>
            <p style={{ margin: "12px 0 0", color: "var(--texte-2)" }}>
              Nous avons envoyé un lien à <strong>{email}</strong>. Cliquez dessus pour activer le compte, puis
              présentez votre organisation. Pensez à regarder dans les courriers indésirables.
            </p>
          </div>
        ) : (
          <form onSubmit={creer} className="carte" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div className="champ"><label htmlFor="organisation">Nom de l'organisation</label><input id="organisation" name="organisation" required autoComplete="organization" /></div>
            <div className="champ"><label htmlFor="nom_membre">Votre nom</label><input id="nom_membre" name="nom_membre" required autoComplete="name" /></div>
            <div className="champ"><label htmlFor="email">Adresse e-mail professionnelle</label><input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nom@entreprise.cd" /></div>
            <div className="grille-champs">
              <div className="champ"><label htmlFor="mot_de_passe">Mot de passe</label><input id="mot_de_passe" name="mot_de_passe" type="password" required minLength={8} autoComplete="new-password" /><small>8 caractères minimum.</small></div>
              <div className="champ"><label htmlFor="confirmation">Confirmer</label><input id="confirmation" name="confirmation" type="password" required minLength={8} autoComplete="new-password" /></div>
            </div>
            <button className="btn btn-ambre" disabled={etat === "envoi"}>{etat === "envoi" ? "Création…" : "Créer mon compte"}</button>
            {etat === "erreur" && <p className="erreur" style={{ margin: 0 }}>{message}</p>}
            <p className="discret" style={{ margin: 0, textAlign: "center" }}>Déjà inscrit ? <Link href="/connexion">Se connecter</Link></p>
          </form>
        )}
      </div>
    </main>
  );
}
