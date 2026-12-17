import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { organisationActive } from "@/lib/organisation";
import { SceneAnimee } from "@/components/SceneAnimee";
import { LogoImage } from "@/components/Logo";
import { Parcours } from "./Parcours";
import { ParcoursConsultant } from "./ParcoursConsultant";

export const metadata = { title: "Votre profil — Libaku AI" };

// Etape 2 apres la creation du compte d'acces : choix du type de profil, puis le parcours adapte.
export default async function Demarrage({ searchParams }: { searchParams: Promise<{ profil?: string }> }) {
  const { profil: profilDemande } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/connexion");

  const { liste } = await organisationActive();
  if (liste.length >= 3) redirect("/tableau-de-bord?limite=1");

  const meta = (user.user_metadata ?? {}) as { org_name?: string; full_name?: string; profil_type?: string };
  // Le type choisi a l'inscription s'applique au premier profil (y compris apres le lien de confirmation).
  const profil = profilDemande ?? (liste.length === 0 ? meta.profil_type : undefined);

  if (profil === "consultant" || profil === "academique") {
    return <ParcoursConsultant publicVise={profil} nomInitial={meta.full_name ?? ""} emailInitial={user.email ?? ""} dejaInscrit={liste.length} />;
  }
  if (profil === "organisation") {
    return (
      <Parcours
        nomInitial={liste.length === 0 ? meta.org_name ?? "" : ""}
        membreInitial={meta.full_name ?? ""}
        emailInitial={user.email ?? ""}
        dejaInscrit={liste.length}
      />
    );
  }

  return (
    <main className="acces choix-profil">
      <SceneAnimee className="scene" intensite={0.6} />
      <div className="choix-contenu" style={{ width: "min(100%, 1040px)" }}>
        <LogoImage hauteur={44} />
        <h1>Qui êtes-vous ?</h1>
        <p>Libaku adapte les opportunités à votre situation.</p>
        <div className="choix-cartes inscription-choix">
          <Link href="/demarrage?profil=organisation" className="choix-carte">
            <span className="choix-icone" aria-hidden="true">🏢</span>
            <b>Une organisation</b>
            <span>Entreprise, SARL, cabinet, ONG / ASBL, startup, université.</span>
            <small>Appels d'offres, subventions, appels à projets, programmes d'innovation.</small>
          </Link>
          <Link href="/demarrage?profil=consultant" className="choix-carte">
            <span className="choix-icone" aria-hidden="true">💼</span>
            <b>Un consultant indépendant</b>
            <span>Expert individuel, national ou international.</span>
            <small>Missions de consultance individuelle correspondant à votre CV.</small>
          </Link>
          <Link href="/demarrage?profil=academique" className="choix-carte">
            <span className="choix-icone" aria-hidden="true">🎓</span>
            <b>Un enseignant, chercheur ou étudiant</b>
            <span>Professeur, chercheur, doctorant, étudiant.</span>
            <small>Bourses, appels de recherche et fellowships correspondant à votre parcours.</small>
          </Link>
        </div>
      </div>
    </main>
  );
}
