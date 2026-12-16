"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Logo } from "@/components/Logo";
import { SceneAnimee } from "@/components/SceneAnimee";

type Profil = "organisation" | "consultant";

// Creation du compte : on choisit d'abord le type de profil, puis le formulaire s'adapte.
export default function Inscription() {
  return <Suspense><FormulaireInscription /></Suspense>;
}

function FormulaireInscription() {
  const router = useRouter();
  const initial = useSearchParams().get("profil");
  const [profil, setProfil] = useState<Profil | null>(initial === "consultant" || initial === "organisation" ? initial : null);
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
          org_name: profil === "organisation" ? String(f.get("organisation") ?? "").trim() : "",
          profil_type: profil,
        },
      },
    });
    if (error) {
      setEtat("erreur");
      setMessage(error.message.includes("already") ? "Un compte existe déjà avec cette adresse. Connectez-vous." : error.message);
      return;
    }
    if (data.session) router.push(`/demarrage?profil=${profil}`);
    else setEtat("confirmer");
  }

  return (
    <main className="acces">
      <SceneAnimee className="scene" intensite={0.7} />
      <div className="contenu"><Logo /></div>
      <div className={profil === null ? "acces-boite large" : "acces-boite"}>
        {profil === null ? (
          <>
            <h1>Créer votre compte</h1>
            <p className="intro">Pour commencer, dites-nous qui vous êtes. Le formulaire s'adapte à votre choix.</p>
            <div className="choix-cartes inscription-choix">
              <button type="button" className="choix-carte" onClick={() => setProfil("organisation")}>
                <span className="choix-icone" aria-hidden="true">🏢</span>
                <b>Une organisation</b>
                <span>Entreprise, SARL, cabinet, ONG / ASBL, startup, université.</span>
                <small>Appels d'offres, subventions, appels à projets.</small>
              </button>
              <button type="button" className="choix-carte" onClick={() => setProfil("consultant")}>
                <span className="choix-icone" aria-hidden="true">👤</span>
                <b>Une personne privée</b>
                <span>Consultant indépendant, expert national ou international.</span>
                <small>Missions de consultance individuelle adaptées à votre CV.</small>
              </button>
            </div>
            <p className="discret" style={{ textAlign: "center", marginTop: 18 }}>Déjà inscrit ? <Link href="/connexion">Se connecter</Link></p>
          </>
        ) : (
          <>
            <h1>{profil === "organisation" ? "Créer le compte de votre organisation" : "Créer votre compte de consultant"}</h1>
            <p className="intro">
              {profil === "organisation"
                ? "Ensuite, vous présentez votre organisation : secteurs, pays, références et pièces légales."
                : "Ensuite, vous déposez votre CV : votre profil se remplit tout seul."}
              {" "}<button type="button" className="lien-retour" onClick={() => { setProfil(null); setEtat("saisie"); }}>Changer de profil</button>
            </p>
        {etat === "confirmer" ? (
          <div className="carte">
            <h2 style={{ fontSize: 24 }}>Confirmez votre adresse e-mail</h2>
            <p style={{ margin: "12px 0 0", color: "var(--texte-2)" }}>
              Nous avons envoyé un lien à <strong>{email}</strong>. Cliquez dessus pour activer le compte, puis{" "}
              {profil === "organisation" ? "présentez votre organisation" : "déposez votre CV"}. Pensez à regarder dans les courriers indésirables.
            </p>
          </div>
        ) : (
          <form onSubmit={creer} className="carte" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            {profil === "organisation" && (
              <div className="champ"><label htmlFor="organisation">Nom de l'organisation</label><input id="organisation" name="organisation" required autoComplete="organization" /></div>
            )}
            <div className="champ"><label htmlFor="nom_membre">{profil === "organisation" ? "Votre nom" : "Nom complet"}</label><input id="nom_membre" name="nom_membre" required autoComplete="name" /></div>
            <div className="champ"><label htmlFor="email">{profil === "organisation" ? "Adresse e-mail professionnelle" : "Adresse e-mail"}</label><input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={profil === "organisation" ? "nom@entreprise.cd" : "prenom.nom@gmail.com"} /></div>
            <div className="grille-champs">
              <div className="champ"><label htmlFor="mot_de_passe">Mot de passe</label><input id="mot_de_passe" name="mot_de_passe" type="password" required minLength={8} autoComplete="new-password" /><small>8 caractères minimum.</small></div>
              <div className="champ"><label htmlFor="confirmation">Confirmer</label><input id="confirmation" name="confirmation" type="password" required minLength={8} autoComplete="new-password" /></div>
            </div>
            <button className="btn btn-ambre" disabled={etat === "envoi"}>{etat === "envoi" ? "Création…" : "Créer mon compte"}</button>
            {etat === "erreur" && <p className="erreur" style={{ margin: 0 }}>{message}</p>}
            <p className="discret" style={{ margin: 0, textAlign: "center" }}>Déjà inscrit ? <Link href="/connexion">Se connecter</Link></p>
          </form>
        )}
          </>
        )}
      </div>
    </main>
  );
}
