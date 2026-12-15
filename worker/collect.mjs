// Etape 1 : collecter les pages des sources actives et les enregistrer dans raw_items.
// Une page deja vue (meme empreinte de contenu) est ignoree.
import { pathToFileURL } from "node:url";
import { db } from "./lib/db.mjs";
import { sha256 } from "./lib/util.mjs";
import * as mediacongo from "./sources/mediacongo.mjs";

// Nom de la source dans la table "sources" -> connecteur.
// Ajouter ici chaque nouveau connecteur (voir README, section "Ajouter une source").
const CONNECTEURS = {
  Mediacongo: mediacongo,
};

const MAX = Number(process.env.COLLECT_MAX_ITEMS_PER_SOURCE ?? 25);

export async function collecterTout({ jusqua = Infinity } = {}) {
  const { data: sources, error } = await db
    .from("sources")
    .select("id, name")
    .eq("is_active", true);
  if (error) throw error;

  let total = 0;
  for (const source of sources) {
    if (Date.now() > jusqua) break;
    const connecteur = CONNECTEURS[source.name];
    if (!connecteur) continue; // source pas encore branchee

    try {
      const elements = await connecteur.collecter({ max: MAX, jusqua });
      let nouveaux = 0;
      for (const el of elements) {
        const { error: e } = await db.from("raw_items").upsert(
          {
            source_id: source.id,
            url: el.url,
            content_hash: sha256(`${el.url}\n${el.contenu}`),
            content: el.contenu.slice(0, 50_000),
          },
          { onConflict: "content_hash", ignoreDuplicates: true }
        );
        if (!e) nouveaux++;
      }
      total += nouveaux;
      await db
        .from("sources")
        .update({
          last_collected_at: new Date().toISOString(),
          health: elements.length > 0 ? "ok" : "degrade",
          last_error: elements.length > 0 ? null : "aucune annonce trouvee",
          ...(elements.length > 0 ? { last_item_at: new Date().toISOString() } : {}),
        })
        .eq("id", source.id);
      console.log(`${source.name} : ${elements.length} pages lues`);
    } catch (e) {
      console.error(`${source.name} : echec (${e.message})`);
      await db
        .from("sources")
        .update({ health: "en_panne", last_error: String(e.message).slice(0, 500) })
        .eq("id", source.id);
    }
  }
  return total;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  collecterTout()
    .then((n) => console.log(`Collecte terminee (${n} pages traitees).`))
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
