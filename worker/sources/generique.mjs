// Connecteurs generiques, pilotes par la configuration de chaque source (table sources.config).
//   rss             : flux RSS / Atom (agregateurs, sites WordPress /feed/)
//   liste           : page listant des annonces -> liens retenus -> pages lues (+ PDF joints)
//   page            : page unique surveillee (programme annuel) ; relue si son contenu change
//   banque_mondiale : API publique des avis de passation de marches de la Banque mondiale
import { htmlVersTexte, lirePdf, pause, telecharger } from "../lib/util.mjs";

// Mots qui signalent une opportunite dans un lien (URL ou texte), en francais et en anglais.
const MOTS = /(appel|offre|tender|rfp|rfq|rfi|eoi|expression[s]?[- ]d|manifestation|march[eé]|procurement|bid|soumission|consult|subvention|grant|funding|financement|fund|call|candidature|apply|application|bourse|fellowship|prize|prix|challenge|concours|accelerat|incubat|programme|program|opportunit|avis|notice|solicitation|request)/i;
const EXCLUS = /(login|connexion|signin|sign-in|register|inscription|contact|about|a-propos|privacy|confidentialit|cookie|terms|mentions|faq|careers?\/?$|newsletter|facebook|twitter|linkedin\.com|instagram|youtube|whatsapp|mailto:|javascript:|\/tag\/|\/author\/|\/page\/\d+|#)/i;

const decoder = (t = "") =>
  t.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&amp;/g, "&");

const balise = (bloc, nom) => {
  const m = bloc.match(new RegExp(`<${nom}(?:\\s[^>]*)?>([\\s\\S]*?)</${nom}>`, "i"));
  return m ? decoder(m[1]).trim() : "";
};

// Zone principale d'une page : <main> ou <article> si present, sinon <body>.
function zonePrincipale(html) {
  for (const nom of ["main", "article"]) {
    const m = html.match(new RegExp(`<${nom}[\\s>][\\s\\S]*?</${nom}>`, "i"));
    if (m && m[0].length > 800) return m[0];
  }
  const b = html.match(/<body[\s\S]*<\/body>/i);
  return b ? b[0] : html;
}

async function lirePage(url, { pdf = true, jusqua = Infinity } = {}) {
  if (/\.pdf(\?|$)/i.test(url)) return `[PIECE JOINTE : ${url.split("/").pop()}]\n${await lirePdf(url)}`;
  const html = await telecharger(url);
  const zone = zonePrincipale(html);
  let contenu = htmlVersTexte(zone).slice(0, 24_000);
  if (pdf) {
    const pdfs = new Set();
    for (const p of zone.matchAll(/href=["']([^"']+\.pdf(?:\?[^"']*)?)["']/gi)) {
      try { pdfs.add(new URL(decoder(p[1]), url).toString()); } catch { /* lien invalide */ }
    }
    for (const lien of [...pdfs].slice(0, 1)) {
      if (Date.now() > jusqua) break;
      try { contenu += `\n\n[PIECE JOINTE : ${lien.split("/").pop()}]\n${await lirePdf(lien, { maxCaracteres: 12_000 })}`; } catch { /* PDF illisible */ }
    }
  }
  return contenu;
}

// --- RSS / Atom ---------------------------------------------------------------
export async function rss({ config, max, dejaVues, jusqua }) {
  const xml = await telecharger(config.url);
  const blocs = [...xml.matchAll(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi)].map((m) => m[0]);
  if (!blocs.length) throw new Error("flux vide ou illisible");
  const elements = [];
  for (const b of blocs) {
    if (elements.length >= max || Date.now() > jusqua) break;
    const titre = htmlVersTexte(balise(b, "title"));
    let lien = balise(b, "link");
    if (!lien) lien = (b.match(/<link[^>]*href=["']([^"']+)["']/i) ?? [])[1] ?? "";
    lien = decoder(lien).trim();
    if (!lien || dejaVues.has(lien)) continue;
    if (config.filtre && !new RegExp(config.filtre, "i").test(`${titre} ${lien}`)) continue;
    const corps = balise(b, "content:encoded") || balise(b, "content") || balise(b, "description") || balise(b, "summary");
    let texte = htmlVersTexte(corps);
    if (texte.length < 900 && config.lire_page !== false) {
      try { texte = await lirePage(lien, { pdf: true, jusqua }); } catch { /* on garde le resume du flux */ }
      await pause(800);
    }
    const date = balise(b, "pubDate") || balise(b, "published") || balise(b, "updated");
    elements.push({ url: lien, contenu: `${titre}\n${date ? `Publie le : ${date}\n` : ""}\n${texte}`.slice(0, 40_000) });
  }
  return elements;
}

// --- Page de liste -------------------------------------------------------------
export async function liste({ config, max, dejaVues, jusqua }) {
  const html = await telecharger(config.url);
  const base = new URL(config.url);
  const motif = config.motif ? new RegExp(config.motif, "i") : null;
  const domaines = new Set([base.hostname, ...(config.domaines ?? [])]);
  const candidats = [];
  const vus = new Set();
  for (const m of html.matchAll(/<a\s[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    let url;
    try { url = new URL(decoder(m[1]), config.url); } catch { continue; }
    url.hash = "";
    const lien = url.toString();
    const texte = htmlVersTexte(m[2]).replace(/\s+/g, " ").trim();
    if (vus.has(lien) || lien === config.url || !/^https?:$/.test(url.protocol)) continue;
    if (!domaines.has(url.hostname) && !motif) continue;
    if (motif) { if (!motif.test(lien)) continue; }
    else if (EXCLUS.test(lien) || texte.length < 20 || !MOTS.test(`${lien} ${texte}`)) continue;
    vus.add(lien);
    candidats.push(lien);
  }
  if (!candidats.length) throw new Error("aucun lien d'annonce reconnu sur la page");
  const elements = [];
  for (const lien of candidats) {
    if (elements.length >= max || Date.now() > jusqua) break;
    if (dejaVues.has(lien)) continue;
    try {
      const contenu = await lirePage(lien, { pdf: config.pdf !== false, jusqua });
      if (contenu.length > 200) elements.push({ url: lien, contenu: contenu.slice(0, 40_000) });
    } catch (e) {
      console.warn(`${config.url} : ${lien} ignoree (${e.message})`);
    }
    await pause(1000);
  }
  return elements;
}

// --- Page unique surveillee ----------------------------------------------------
export async function page({ config }) {
  const contenu = await lirePage(config.url, { pdf: config.pdf === true });
  return contenu.length > 200 ? [{ url: config.url, contenu: contenu.slice(0, 40_000) }] : [];
}

// --- Banque mondiale (API publique) ------------------------------------------------
export async function banque_mondiale({ config, max, dejaVues }) {
  const params = new URLSearchParams({ format: "json", rows: String(Math.max(max * 3, 20)), os: "0", srt: "noticedate", order: "desc", ...(config.params ?? {}) });
  const reponse = await fetch(`https://search.worldbank.org/api/v2/procnotices?${params}`, {
    headers: { Accept: "application/json", "User-Agent": "LibakuAI/0.2" },
    signal: AbortSignal.timeout(30_000),
  });
  if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
  const json = await reponse.json();
  const brut = json.procnotices ?? json.documents ?? [];
  const avis = Array.isArray(brut) ? brut : Object.values(brut);
  const elements = [];
  for (const a of avis) {
    if (elements.length >= max) break;
    if (!a || typeof a !== "object" || !a.id) continue;
    const url = `https://projects.worldbank.org/en/projects-operations/procurement-detail/${a.id}`;
    if (dejaVues.has(url)) continue;
    const champs = [
      ["Type d'avis", a.notice_type], ["Objet", a.bid_description], ["Projet", a.project_name], ["Pays", a.project_ctry_name],
      ["Reference", a.bid_reference_no], ["Methode", a.procurement_method_name], ["Categorie", a.procurement_group],
      ["Acheteur", a.contact_organization], ["Publie le", a.noticedate], ["Date limite de soumission", a.submission_deadline_date],
    ].filter(([, v]) => v).map(([k, v]) => `${k} : ${v}`);
    const texte = a.notice_text ? htmlVersTexte(String(a.notice_text)) : "";
    elements.push({ url, contenu: `Banque mondiale - avis de passation de marche\n${champs.join("\n")}\n\n${texte}`.slice(0, 40_000) });
  }
  if (!avis.length) throw new Error("reponse de l'API vide");
  return elements;
}
