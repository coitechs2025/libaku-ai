// Point d'entree de la tache planifiee (cron Hostinger, toutes les 2 heures) :
// collecte -> extraction IA -> score. Doit finir en moins de 30 minutes.
import { collecterTout } from "./collect.mjs";
import { extraireLot } from "./extract.mjs";
import { scorerTout } from "./score.mjs";

const debut = Date.now();
try {
  const pages = await collecterTout();
  console.log(`[1/3] ${pages} pages collectees`);
  if (process.env.ANTHROPIC_API_KEY) {
    const opps = await extraireLot();
    console.log(`[2/3] ${opps} opportunites extraites`);
  } else {
    // Sans cle IA, les pages collectees attendent : elles seront extraites des que la cle sera ajoutee.
    console.log("[2/3] extraction sautee : ANTHROPIC_API_KEY absente");
  }
  const matches = await scorerTout();
  console.log(`[3/3] ${matches} correspondances calculees`);
} catch (e) {
  console.error("Cycle interrompu :", e);
  process.exitCode = 1;
} finally {
  console.log(`Duree : ${Math.round((Date.now() - debut) / 1000)} s`);
}
