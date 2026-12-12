import { creerEntreprise } from "../actions";

export default async function Demarrage({
  searchParams,
}: {
  searchParams: Promise<{ erreur?: string }>;
}) {
  const { erreur } = await searchParams;

  return (
    <main className="conteneur" style={{ maxWidth: 640 }}>
      <h1>Présentez votre entreprise</h1>
      <p className="discret">
        Ces informations permettent à l'IA de retenir uniquement les opportunités qui vous
        concernent. Vous pourrez les compléter plus tard.
      </p>
      {erreur && <p className="erreur">{erreur}</p>}
      <form action={creerEntreprise} className="carte">
        <label htmlFor="nom">Nom de l'entreprise ou de l'organisation</label>
        <input id="nom" name="nom" required />

        <label htmlFor="nom_membre">Votre nom</label>
        <input id="nom_membre" name="nom_membre" />

        <label htmlFor="type">Type</label>
        <select id="type" name="type" defaultValue="entreprise">
          <option value="entreprise">Entreprise / PME</option>
          <option value="cabinet">Cabinet de conseil</option>
          <option value="ong">ONG / ASBL</option>
          <option value="startup">Startup</option>
          <option value="universite">Université / centre de recherche</option>
        </select>

        <label htmlFor="secteurs">Secteurs (séparés par des virgules)</label>
        <input id="secteurs" name="secteurs" placeholder="informatique, santé, éducation" />

        <label htmlFor="mots_cles">Mots-clés de votre activité</label>
        <input id="mots_cles" name="mots_cles" placeholder="logiciel, formation, audit, solaire" />

        <label htmlFor="pays">Pays d'intervention (codes, séparés par des virgules)</label>
        <input id="pays" name="pays" defaultValue="CD" />

        <label htmlFor="email_alerte">Email pour l'alerte du matin</label>
        <input id="email_alerte" name="email_alerte" type="email" />

        <label htmlFor="whatsapp">Numéro WhatsApp (format +243...)</label>
        <input id="whatsapp" name="whatsapp" placeholder="+243..." />

        <p />
        <button className="bouton">Créer mon espace</button>
      </form>
    </main>
  );
}
