import Link from "next/link";

export default function Accueil() {
  return (
    <main className="conteneur">
      <h1>Ne ratez plus aucun appel d'offres, subvention ou appel à l'innovation.</h1>
      <p>
        Libaku AI surveille chaque jour les sites des bailleurs, des agences de l'ONU et des
        marchés publics en RDC. L'IA lit chaque annonce, retient celles qui correspondent à votre
        entreprise et vous les envoie chaque matin par email et WhatsApp.
      </p>
      <div className="carte">
        <strong>Trois familles d'opportunités</strong>
        <ul>
          <li>Marchés : appels d'offres, RFP, RFQ, AMI</li>
          <li>Subventions : appels à propositions, grants, financements de bailleurs</li>
          <li>Innovation : concours, prix, accélérateurs et fonds pour startups</li>
        </ul>
      </div>
      <Link href="/connexion" className="bouton">Commencer</Link>
    </main>
  );
}
