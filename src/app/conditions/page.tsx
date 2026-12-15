import { PageLegale } from "@/components/accueil/PageLegale";

export const metadata = { title: "Conditions d'utilisation — LIBAKU AI" };

export default function Conditions() {
  return (
    <PageLegale titre="Conditions d'utilisation" majLe="15 décembre 2026">
      <h2>Le service</h2>
      <p>LIBAKU AI est un service de veille qui repère des opportunités publiées par des tiers (appels d'offres, subventions, appels à projets, programmes d'innovation), les résume et les rapproche du profil de votre organisation.</p>
      <h2>Nature des informations</h2>
      <p>Les résumés, scores, analyses d'éligibilité et rapports sont produits automatiquement et ont une valeur indicative. Seuls les documents officiels publiés par l'émetteur de chaque opportunité font foi : vérifiez toujours le dossier complet avant de candidater.</p>
      <h2>Votre compte</h2>
      <p>Vous êtes responsable de l'exactitude des informations saisies et de la confidentialité de vos accès. Un compte peut gérer jusqu'à trois organisations.</p>
      <h2>Programme pilote</h2>
      <p>Le service est actuellement en phase pilote : des fonctionnalités peuvent évoluer, être ajoutées ou retirées. Ces conditions seront complétées avant l'ouverture commerciale.</p>
      <h2>Contact</h2>
      <p>C&amp;O ITECH SOLUTIONS — <a href="mailto:direction@coitechs.com">direction@coitechs.com</a></p>
    </PageLegale>
  );
}
