// Etape 1 : collecter les pages des sources actives et les enregistrer dans raw_items.
// - chaque source a un connecteur (sources.connector) et une configuration (sources.config)
// - les sources les moins recemment collectees passent en premier (rotation)
// - plusieurs sources sont lues en parallele, dans le budget de temps du passage
// - une URL deja collectee n'est pas relue (sauf connecteur "page", qui suit les changements)
import { pathToFileURL } from "node:url";
import { db } from "./lib/db.mjs";
import { sha256 } from "./lib/util.mjs";
import * as mediacongo from "./sources/mediacongo.mjs";
import * as generique from "./sources/generique.mjs";

const CONNECTEURS = {
  mediacongo: ({ max, jusqua }) => mediacongo.collecter({ max, jusqua }),
  rss: generique.rss,
  liste: generique.liste,
  page: generique.page,
  banque_mondiale: generique.banque_mondiale,
};

const MAX_DEFAUT = Math.min(Number(process.env.COLLECT_MAX_ITEMS_PER_SOURCE ?? 5), 8);
const PARALLELE = Number(process.env.COLLECT_PARALLEL ?? 6);

async function urlsDejaVues(sourceId) {
  const { data } = await db.from("raw_items").select("url").eq("source_id", sourceId).order("collected_at", { ascending: false }).limit(3000);
  return new Set((data ?? []).map((r) => r.url));
}

async function traiterSource(source, jusqua) {
  const connecteur = CONNECTEURS[source.connector];
  if (!connecteur) return 0;
  const debut = new Date().toISOString();
  try {
    const dejaVues = source.connector === "page" ? new Set() : await urlsDejaVues(source.id);
    const elements = await connecteur({ config: { url: source.url, ...(source.config ?? {}) }, max: source.config?.max ?? MAX_DEFAUT, dejaVues, jusqua });
    let nouveaux = 0;
    for (const el of elements) {
      const { data, error } = await db.from("raw_items").upsert(
        { source_id: source.id, url: el.url, content_hash: sha256(`${el.url}\n${el.contenu}`), content: el.contenu.slice(0, 50_000) },
        { onConflict: "content_hash", ignoreDuplicates: true }
      ).select("id");
      if (!error && data?.length) nouveaux++;
    }
    await db.from("sources").update({
      last_collected_at: debut,
      health: "ok",
      last_error: null,
      ...(nouveaux > 0 ? { last_item_at: debut } : {}),
    }).eq("id", source.id);
    console.log(`${source.name} : ${elements.length} lues, ${nouveaux} nouvelles`);
    return nouveaux;
  } catch (e) {
    console.error(`${source.name} : echec (${e.message})`);
    await db.from("sources").update({ last_collected_at: debut, health: "en_panne", last_error: String(e.message).slice(0, 500) }).eq("id", source.id);
    return 0;
  }
}

export async function collecterTout({ jusqua = Infinity } = {}) {
  const { data: sources, error } = await db
    .from("sources")
    .select("id, name, url, connector, config")
    .eq("is_active", true)
    .not("connector", "is", null)
    .order("last_collected_at", { ascending: true, nullsFirst: true });
  if (error) throw error;

  let total = 0;
  const file = [...sources];
  // Une source demarree a besoin d'environ 15 s : on n'en lance plus une fois le budget presque ecoule.
  const travailleur = async () => {
    while (file.length && Date.now() < jusqua - 12_000) {
      const s = file.shift();
      total += await traiterSource(s, jusqua);
    }
  };
  await Promise.all(Array.from({ length: PARALLELE }, travailleur));
  return total;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  collecterTout()
    .then((n) => console.log(`Collecte terminee (${n} nouvelles pages).`))
    .catch((e) => { console.error(e); process.exit(1); });
}
