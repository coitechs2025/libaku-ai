import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { FORMULES } from "@/lib/formules";
import "../accueil.css";

export const metadata: Metadata = {
  title: "Tarifs — LIBAKU AI",
  description: "Formules LIBAKU AI : Découverte gratuite, Essentiel, Pro et Cabinet. Veille, analyses d'éligibilité et rédaction assistée par l'IA.",
};

const CONTACT = "direction@coitechs.com";
const mailto = (sujet: string) => `mailto:${CONTACT}?subject=${encodeURIComponent(sujet)}`;

export default function Tarifs() {
  const publiques = FORMULES.filter((f) => f.publique && f.code !== "consultant");
  const consultant = FORMULES.find((f) => f.code === "consultant")!;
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

      <main className="lk-section" style={{ paddingTop: 150 }}>
        <div className="lk-entete">
          <p className="lk-surtitre">Tarifs</p>
          <h1 style={{ fontSize: "clamp(34px, 4.4vw, 54px)", letterSpacing: "-0.03em" }}>Une formule pour chaque rythme de candidature.</h1>
          <p>La veille reste gratuite. Vous payez pour ce qui vous fait gagner du temps : l'analyse d'éligibilité et la rédaction de vos réponses.</p>
        </div>

        <div className="lk-tarifs">
          {publiques.map((f) => (
            <article key={f.code} className={f.code === "pro" ? "lk-tarif vedette" : "lk-tarif"}>
              {f.code === "pro" && <span className="lk-tarif-badge">Recommandée</span>}
              <h2>{f.nom}</h2>
              <p className="lk-tarif-accroche">{f.accroche}</p>
              <p className="lk-tarif-prix">
                {f.prixMensuelUsd === null ? <strong>Sur devis</strong> : f.prixMensuelUsd === 0 ? <strong>Gratuit</strong> : <><strong>{f.prixMensuelUsd} $</strong><span> / mois</span></>}
              </p>
              <ul>{f.inclus.map((x) => <li key={x}>{x}</li>)}</ul>
              {f.code === "decouverte" ? (
                <Link href="/inscription" className="lk-btn lk-btn-verre">Créer mon compte</Link>
              ) : f.code === "cabinet" ? (
                <a href={mailto("LIBAKU AI - formule Cabinet")} className="lk-btn lk-btn-verre">Nous contacter</a>
              ) : (
                <Link href="/abonnement" className="lk-btn lk-btn-primaire">Activer {f.nom}</Link>
              )}
            </article>
          ))}
        </div>

        <div className="lk-tarif-consultant">
          <div>
            <p className="lk-surtitre" style={{ marginBottom: 8 }}>Consultants indépendants</p>
            <h2>{consultant.nom} — <span className="lk-degrade">{consultant.prixMensuelUsd} $ / mois</span></h2>
            <p>Déposez votre CV : Libaku remplit votre profil et vous envoie uniquement les missions de consultance individuelle qui correspondent à votre parcours.</p>
            <ul>{consultant.inclus.map((x) => <li key={x}>{x}</li>)}</ul>
          </div>
          <Link href="/inscription" className="lk-btn lk-btn-primaire">Créer mon profil consultant</Link>
        </div>

        <div className="lk-tarifs-notes">
          <p><b>Paiement</b> — M-Pesa, Airtel Money ou Orange Money, en USD. Après votre paiement, déclarez la référence de transaction depuis la page Abonnement de votre espace : le compte est débloqué dès la confirmation.</p>
          <p><b>Essai gratuit</b> — À l'inscription, Libaku réalise une première collecte d'opportunités pour votre organisation. Les opportunités trouvées ensuite sont réservées aux abonnés.</p>
          <p><b>Quotas</b> — Les compteurs d'analyses et de premiers jets repartent à zéro le 1<sup>er</sup> de chaque mois. Un compte peut gérer jusqu'à 3 organisations.</p>
          <p><b>Montage de dossier</b> — Besoin d'aller plus loin ? L'équipe de C&amp;O ITECH SOLUTIONS peut monter votre dossier avec vous. <a href={mailto("LIBAKU AI - accompagnement au montage de dossier")}>Écrivez-nous</a>.</p>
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
