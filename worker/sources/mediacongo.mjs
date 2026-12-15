// Connecteur Mediacongo : page de liste des appels d'offres, puis chaque annonce.
// Les liens d'annonce ont la forme /appel-societe-<numero>_<titre>.html
import { htmlVersTexte, lirePdf, pause, telecharger } from "../lib/util.mjs";

const BASE = "https://www.mediacongo.net";
const LISTE = `${BASE}/appels.html`;

export async function collecter({ max = 25, jusqua = Infinity } = {}) {
  const html = await telecharger(LISTE);
  const liens = new Set();
  for (const m of html.matchAll(/href=["']([^"']*appel-[a-z-]*\d+_[^"']+\.html)["']/gi)) {
    liens.add(new URL(m[1], BASE).toString());
  }

  const elements = [];
  for (const url of [...liens].slice(0, max)) {
    if (Date.now() > jusqua) break; // budget de temps ecoule (appel par le web)
    try {
      const page = await telecharger(url);
      // L'annonce commence au titre <h1> (bloc .more_hemploi_left, verifie en dec. 2026) :
      // on ignore le menu du site qui le precede.
      const debut = page.search(/<h1[\s>]/i);
      const zone = debut >= 0 ? page.slice(debut, debut + 80_000) : page;
      let contenu = htmlVersTexte(zone).slice(0, 20_000);
      // Pieces jointes PDF (souvent le DAO ou les TdR, avec la date limite) : 2 au plus.
      const pdfs = new Set();
      for (const p of zone.matchAll(/href=["']([^"']+\.pdf(?:\?[^"']*)?)["']/gi)) pdfs.add(new URL(p[1], url).toString());
      for (const lien of [...pdfs].slice(0, 2)) {
        if (Date.now() > jusqua) break;
        try {
          const texte = await lirePdf(lien);
          if (texte) contenu += `\n\n[PIECE JOINTE : ${lien.split("/").pop()}]\n${texte}`;
        } catch (e) {
          console.warn(`Mediacongo : piece jointe ${lien} ignoree (${e.message})`);
        }
      }
      elements.push({ url, contenu });
    } catch (e) {
      console.warn(`Mediacongo : ${url} ignoree (${e.message})`);
    }
    await pause(1500); // politesse envers le site
  }
  return elements;
}
