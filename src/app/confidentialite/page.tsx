import { PageLegale } from "@/components/accueil/PageLegale";

export const metadata = { title: "Confidentialité — LIBAKU AI" };

export default function Confidentialite() {
  return (
    <PageLegale titre="Politique de confidentialité" majLe="15 décembre 2026">
      <h2>Qui traite vos données</h2>
      <p>LIBAKU AI est édité par C&amp;O ITECH SOLUTIONS. Pour toute question : <a href="mailto:direction@coitechs.com">direction@coitechs.com</a>.</p>
      <h2>Données collectées</h2>
      <ul>
        <li>Votre compte : nom, adresse e-mail et, si vous le souhaitez, numéro WhatsApp pour les alertes.</li>
        <li>Le profil de votre organisation : nom, type, secteurs, mots-clés, zones d'intervention, références réalisées et logo.</li>
        <li>Pour un abonnement : formule choisie, opérateur, numéro de téléphone payeur et référence de la transaction Mobile Money, rapprochés du SMS de confirmation reçu par le bénéficiaire.</li>
        <li>Les numéros et dates de vos pièces légales (RCCM, Id. Nat., etc.). Les documents eux-mêmes ne sont jamais téléversés ni conservés.</li>
      </ul>
      <h2>Utilisation</h2>
      <p>Ces informations servent uniquement à sélectionner les opportunités qui vous correspondent, à calculer leur score, à produire les analyses d'éligibilité et à vous envoyer vos alertes. Elles ne sont ni vendues ni cédées.</p>
      <h2>Sous-traitants techniques</h2>
      <p>Les données sont hébergées chez Supabase (base de données) et Hostinger (application). Les analyses par intelligence artificielle sont réalisées via l'API d'Anthropic ; seules les informations nécessaires à l'analyse lui sont transmises.</p>
      <h2>Vos droits</h2>
      <p>Vous pouvez à tout moment consulter, corriger ou supprimer vos informations depuis votre profil, ou demander la suppression de votre compte par e-mail.</p>
    </PageLegale>
  );
}
