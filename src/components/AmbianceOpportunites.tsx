/*
 * Ambiance de la page d'inscription : aurores lumineuses qui respirent et
 * fiches d'opportunités en verre dépoli qui flottent autour du formulaire,
 * chacune avec son score qui s'allume. 100 % CSS : léger et fluide.
 */
const FICHES = [
  { type: "Appel d'offres", source: "Banque mondiale", titre: "Digitalisation des services publics", score: 92, pays: "RDC", x: "4%", y: "16%", d: 0 },
  { type: "Mission individuelle", source: "PNUD", titre: "Expert en suivi-évaluation", score: 88, pays: "Kinshasa", x: "77%", y: "12%", d: 1.6 },
  { type: "Subvention", source: "Union européenne", titre: "Innovation numérique en Afrique centrale", score: 81, pays: "Régional", x: "6%", y: "58%", d: 3.1 },
  { type: "Appel à projets", source: "AFD", titre: "Énergies propres et inclusion", score: 76, pays: "RDC · Congo", x: "79%", y: "52%", d: 0.8 },
  { type: "Consultance", source: "UNICEF", titre: "Consultant national en éducation", score: 85, pays: "Lubumbashi", x: "70%", y: "82%", d: 2.4 },
  { type: "Programme", source: "BAD", titre: "Accélérateur de startups agritech", score: 79, pays: "Afrique", x: "12%", y: "86%", d: 4.2 },
];

export function AmbianceOpportunites() {
  return (
    <div className="ambiance" aria-hidden="true">
      <span className="aurore a1" />
      <span className="aurore a2" />
      <span className="aurore a3" />
      <span className="balayage" />
      {FICHES.map((f, i) => (
        <div key={i} className="fiche-flottante" style={{ left: f.x, top: f.y, animationDelay: `-${f.d * 2}s`, ["--d" as string]: `${f.d}s` }}>
          <div className="ff-tete">
            <span className="ff-type">{f.type}</span>
            <span className="ff-score" style={{ ["--s" as string]: f.score }}><b>{f.score}</b></span>
          </div>
          <p className="ff-titre">{f.titre}</p>
          <p className="ff-pied"><span className="ff-point" />{f.source} · {f.pays}</p>
        </div>
      ))}
    </div>
  );
}
