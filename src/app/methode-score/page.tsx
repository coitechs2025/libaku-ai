import { PageLegale } from "@/components/accueil/PageLegale";

export const metadata = { title: "Méthode de calcul du score — LIBAKU AI" };

export default function MethodeScore() {
  return (
    <PageLegale titre="Comment le score Libaku est calculé" majLe="16 décembre 2026">
      <p>
        Le score (0 à 100) mesure à quel point une opportunité correspond à votre organisation. Il est calculé de la même
        façon pour toutes les annonces et toutes les organisations, et chaque note est expliquée sur la fiche.
        Une information absente de l'annonce ne rapporte jamais le maximum, et une annonce sans lien réel avec votre métier ne reçoit aucun point de pertinence : le score reflète ce qui est établi.
      </p>
      <h2>1. Pertinence thématique — jusqu'à 45 points</h2>
      <p>
        Le texte de l'annonce (titre, résumé, secteurs, termes de référence) est comparé à votre profil (mots-clés,
        secteurs, technologies, présentation) par une <b>similarité cosinus TF-IDF</b>, méthode de référence en recherche
        d'information : chaque mot pèse d'autant plus qu'il est rare dans l'ensemble des annonces. Un mot banal comme
        « fourniture » compte peu ; un terme spécialisé comme « télédétection » compte beaucoup. Les mots-clés retrouvés
        tels quels dans l'annonce ajoutent un bonus (8 points au plus).
      </p>
      <h2>2. Expérience prouvée — jusqu'à 25 points</h2>
      <p>
        Chacune de vos références réalisées est comparée à l'annonce avec la même méthode. La plus proche donne jusqu'à
        20 points ; chaque référence proche supplémentaire ajoute 2,5 points (5 au plus). L'expérience ne compte
        pleinement que si l'annonce touche aussi votre métier.
      </p>
      <h2>3. Éligibilité — jusqu'à 20 points</h2>
      <ul>
        <li>Pays : 8 points si l'annonce vise un pays où vous intervenez, 4 si elle ne le précise pas. Pays non couvert : score plafonné à 35.</li>
        <li>Type d'organisation : 6 points si votre type est visé, 3 s'il n'est pas précisé. Type exclu : score plafonné à 40.</li>
        <li>Pièces administratives : 6 points au prorata des pièces exigées présentes et valides dans votre registre, 3 si l'annonce n'en cite pas.</li>
        <li>Appels réservés aux jeunes entreprises : une organisation trop ancienne est plafonnée à 30.</li>
      </ul>
      <h2>4. Faisabilité — jusqu'à 10 points</h2>
      <p>
        Délai restant (6 points à 14 jours ou plus, 4 entre 7 et 14 jours, 1 sous 7 jours, 3 si la date n'est pas connue)
        et montant compris dans votre fourchette (4 points, 2 si l'un des deux n'est pas connu).
      </p>
      <h2>Vérifié par un recruteur, pas seulement par des mots-clés</h2>
      <p>
        Un mot commun ne suffit pas. Avant d'être affichée ou envoyée par e-mail, chaque annonce est relue par l'IA de Libaku
        dans le rôle d'un comité de sélection : pour un expert, avec son CV (a-t-il déjà exercé ce métier ? une bourse de master
        vise-t-elle vraiment son niveau ?) ; pour une organisation, avec sa description et ses références (le cœur de l'appel
        relève-t-il de son métier ? son type est-il admissible ?). Les annonces hors métier sont écartées. Pour les autres, le
        score final combine ce jugement (65 %) et la proximité des textes (35 %), et la phrase « Pourquoi » explique la décision.
      </p>
      <h2>Un score stable</h2>
      <p>
        Une fois calculé, le score d'une annonce ne bouge plus tant que rien ne change. Il n'est recalculé que si votre profil
        change (description, secteurs, mots-clés, références, pièces, CV), si l'annonce elle-même est modifiée, ou si la date
        limite franchit un palier (moins de 14 jours, moins de 7 jours, moins de 2 jours). L'arrivée de nouvelles annonces
        ne modifie pas les scores déjà attribués.
      </p>
      <h2>Lecture du score</h2>
      <ul>
        <li><b>70 et plus</b> : forte correspondance, à étudier en priorité.</li>
        <li><b>50 à 69</b> : correspondance partielle, à vérifier (souvent un consortium ou une sous-traitance).</li>
        <li><b>25 à 49</b> : lien faible, affiché pour information.</li>
        <li>Sous 25, l'annonce n'est pas proposée.</li>
      </ul>
      <p>
        Le score aide à trier ; il ne remplace pas l'<b>analyse d'éligibilité</b>, qui lit l'annonce complète et ses pièces
        jointes pour vérifier chaque critère. Plus votre profil et vos références sont précis, plus le score est fiable.
      </p>
    </PageLegale>
  );
}
