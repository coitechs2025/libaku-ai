import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { formulesPour, type Formule } from "@/lib/formules";
import { phasePilote } from "@/lib/acces";
import "../accueil.css";

export const metadata: Metadata = {
  title: "Tarifs — LIBAKU AI",
  description: "Trois formules pour les organisations (10, 13, 17 $ par mois) et trois pour les particuliers : consultants, enseignants, chercheurs, étudiants (3, 5, 7 $ par mois).",
};

function Carte({ f, vedette }: { f: Formule; vedette: boolean }) {
  return (
    <article className={vedette ? "lk-tarif vedette" : "lk-tarif"}>
      {vedette && <span className="lk-tarif-badge">Le plus choisi</span>}
      <p className="lk-tarif-niveau">Niveau {f.niveau}</p>
      <h3>{f.nom}</h3>
      <p className="lk-tarif-prix"><strong>{f.prixMensuelUsd} $</strong><span> / mois</span></p>
      <p className="lk-tarif-accroche">{f.accroche}</p>
      <ul>
        {f.inclus.map((x) => (
          <li key={x.texte}>{x.texte}{x.bientot && <em className="lk-bientot">bientôt</em>}</li>
        ))}
      </ul>
      <Link href="/inscription" className={vedette ? "lk-btn lk-btn-primaire" : "lk-btn lk-btn-verre"}>Commencer</Link>
    </article>
  );
}

export default async function Tarifs({ searchParams }: { searchParams: Promise<{ pour?: string }> }) {
  const { pour } = await searchParams;
  const consultants = pour === "consultants";
  const liste = formulesPour(consultants ? "consultant" : "organisation");
  const pilote = await phasePilote();

  return (
    <div className="lk">
      <header className="lk-nav">
        <div className="lk-nav-interieur">
          <Logo />
          <div className="lk-nav-actions">
            <Link href="/#connexion" className="lk-lien-connexion">Connexion</Link>
            <Link href="/inscription" className="lk-btn lk-btn-primaire lk-btn-petit">Commencer</Link>
          </div>
        </div>
      </header>

      <main className="lk-section lk-page-tarifs">
        <div className="lk-entete" style={{ textAlign: "center", margin: "0 auto 36px" }}>
          <p className="lk-surtitre">Tarifs</p>
          <h1 style={{ fontSize: "clamp(34px, 4.4vw, 52px)", letterSpacing: "-0.03em" }}>Simple, à la mesure de votre activité.</h1>
          <p>Première collecte offerte à l'inscription. Sans engagement, payable par Mobile Money.</p>
        </div>
        {pilote && (
          <div className="lk-pilote" role="note">
            <b>Phase pilote : tout est gratuit.</b> Pendant le pilote, organisations et particuliers profitent de tout le service sans payer.
            Les tarifs ci-dessous s'appliqueront après le pilote ; vous serez prévenu avant.
            <Link href="/inscription" className="lk-btn lk-btn-primaire lk-btn-petit">Commencer gratuitement</Link>
          </div>
        )}

        <nav className="lk-bascule" aria-label="Choisir le type de profil">
          <Link href="/tarifs" className={!consultants ? "on" : ""} aria-current={!consultants ? "page" : undefined}>Organisations</Link>
          <Link href="/tarifs?pour=consultants" className={consultants ? "on" : ""} aria-current={consultants ? "page" : undefined}>Particuliers</Link>
        </nav>

        <p className="lk-tarifs-intro">
          {consultants
            ? "Consultants, enseignants, chercheurs et étudiants : déposez votre CV, Libaku vous envoie les missions, bourses et appels de recherche qui vous correspondent."
            : "Entreprises, SARL, cabinets, ONG / ASBL, startups et universités."}
        </p>

        <div className="lk-tarifs trois">
          {liste.map((f) => <Carte key={f.code} f={f} vedette={f.niveau === 2} />)}
        </div>

        <div className="lk-tarifs-notes">
          <p><b>Paiement</b> — M-Pesa, Airtel Money ou Orange Money, en USD, depuis la page Abonnement de votre espace. Le compte est débloqué dès la confirmation du paiement.</p>
          <p><b>Essai</b> — À l'inscription, Libaku réalise une première collecte pour votre profil. Les opportunités trouvées ensuite sont réservées aux abonnés.</p>
          <p><b>« bientôt »</b> — Fonction en cours de mise en service ; elle sera incluse sans supplément dans la formule.</p>
        </div>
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
