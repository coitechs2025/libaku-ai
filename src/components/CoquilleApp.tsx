import Link from "next/link";
import { Logo } from "./Logo";
import { IcoDoc, IcoGrille, IcoProfil, IcoSignet } from "./Icones";
import { deconnexion } from "@/app/actions";

type Page = "opportunites" | "sauvegardes" | "profil";

// Mise en page de l'espace connecte : menu lateral vert foret + contenu.
export function CoquilleApp({ actif, children }: { actif: Page; children: React.ReactNode }) {
  const cls = (p: Page) => (p === actif ? "actif" : undefined);
  return (
    <div className="app">
      <aside className="barre">
        <Logo href="/tableau-de-bord" />
        <nav aria-label="Navigation principale">
          <Link href="/tableau-de-bord" className={cls("opportunites")}><IcoGrille />Opportunités</Link>
          <Link href="/tableau-de-bord?vue=sauvegardes" className={cls("sauvegardes")}><IcoSignet />Sauvegardées</Link>
          <Link href="/profil#registre"><IcoDoc />Documents légaux</Link>
          <Link href="/profil" className={cls("profil")}><IcoProfil />Profil de l'entreprise</Link>
        </nav>
        <div className="encart">
          <strong>Alerte du matin</strong>
          <div>Chaque jour à 7 h par e-mail et WhatsApp.</div>
        </div>
        <form action={deconnexion}>
          <button type="submit">Se déconnecter</button>
        </form>
      </aside>
      <main className="principal">{children}</main>
    </div>
  );
}
