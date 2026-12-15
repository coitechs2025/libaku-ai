import { createHash } from "node:crypto";

export const USER_AGENT =
  "LibakuAI/0.1 (+veille d'opportunites ; contact: CO ITECH SOLUTIONS)";

export const sha256 = (texte) => createHash("sha256").update(texte).digest("hex");

export const pause = (ms) => new Promise((r) => setTimeout(r, ms));

// Retire accents, ponctuation et espaces multiples : sert au dedoublonnage.
export function normaliser(texte = "") {
  return texte
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// Convertit une page HTML en texte lisible (sans dependance externe).
export function htmlVersTexte(html = "") {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<(br|\/p|\/div|\/li|\/h\d|\/tr)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}

export async function telecharger(url) {
  const reponse = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "text/html,application/json" },
    signal: AbortSignal.timeout(30_000),
  });
  if (!reponse.ok) throw new Error(`HTTP ${reponse.status} sur ${url}`);
  return reponse.text();
}

// Lit le texte d'une piece jointe PDF (DAO, TdR, avis). Taille limitee a 8 Mo.
export async function lirePdf(url, { maxCaracteres = 14_000 } = {}) {
  const reponse = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/pdf" },
    signal: AbortSignal.timeout(30_000),
  });
  if (!reponse.ok) throw new Error(`HTTP ${reponse.status} sur ${url}`);
  const taille = Number(reponse.headers.get("content-length") ?? 0);
  if (taille > 8_000_000) throw new Error("PDF trop volumineux");
  const octets = new Uint8Array(await reponse.arrayBuffer());
  if (octets.byteLength > 8_000_000) throw new Error("PDF trop volumineux");
  const { extractText, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(octets);
  const { text } = await extractText(pdf, { mergePages: true });
  const brut = Array.isArray(text) ? text.join("\n") : String(text ?? "");
  return brut.replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim().slice(0, maxCaracteres);
}
