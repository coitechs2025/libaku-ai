import Link from "next/link";
import { Logo } from "@/components/Logo";
import "../../app/accueil.css";

// Mise en page commune des pages d'information (confidentialite, conditions).
export function PageLegale({ titre, majLe, children }: { titre: string; majLe: string; children: React.ReactNode }) {
  return (
    <div className="lk">
      <header className="lk-nav">
        <div className="lk-nav-interieur">
          <Logo />
          <div className="lk-nav-actions">
            <Link href="/connexion" className="lk-lien-connexion">Connexion</Link>
            <Link href="/inscription" className="lk-btn lk-btn-primaire lk-btn-petit">Commencer</Link>
          </div>
        </div>
      </header>
      <main className="lk-section lk-legal">
        <p className="lk-surtitre">Information</p>
        <h1>{titre}</h1>
        <p className="lk-legal-maj">Version provisoire du {majLe} — programme pilote.</p>
        {children}
        <p><Link href="/">← Retour à l'accueil</Link></p>
      </main>
      <footer className="lk-pied">
        <div className="lk-pied-bas">
          <p><b>LIBAKU AI — Un produit de C&amp;O ITECH SOLUTIONS</b></p>
          <p><Link href="/confidentialite">Confidentialité</Link> · <Link href="/conditions">Conditions d'utilisation</Link></p>
        </div>
      </footer>
    </div>
  );
}
