// Dossier de candidature d'un expert : CV adapte a une offre precise + lettre de motivation.
// Genere par l'IA a partir du CV original (jamais invente), relu par l'expert avant envoi.

export const SEUIL_CANDIDATURE = 50;

// Pieces que l'offre demande : CV seul, CV + lettre, ou CV + offre technique (+ offre financiere).
export type Pieces = { lettre: boolean; offre_technique: boolean; offre_financiere: boolean; pages: number };

const sansAcc = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const NOMBRES: Record<string, number> = { deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, dix: 10, two: 2, three: 3, four: 4, five: 5, ten: 10 };

// Lecture de l'annonce : quelles pieces sont exigees, et la limite de pages de l'offre technique.
export function detecterPieces(texte: string): Pieces & { indices: string[] } {
  const t = sansAcc(texte);
  const indices: string[] = [];
  const cherche = (re: RegExp, libelle: string) => { const m = t.match(re); if (m) indices.push(`${libelle} : « …${m[0]}… »`); return !!m; };
  const offre_technique = cherche(/(offre|proposition|proposal|soumission) techni(que|cal)|technical (offer|proposal)|note (methodologique|technique)|methodolog(ie|y) (proposee|proposed|de travail)|approche methodologique/, "Offre technique");
  const offre_financiere = cherche(/(offre|proposition|proposal|soumission) financ(iere|ial)|financial (offer|proposal)|offre de prix|proposition de prix|price (offer|proposal)|budget detaille|honoraires? (propose|demande)|all[- ]inclusive (daily|lump)|lump[- ]sum/, "Offre financière");
  const lettre = cherche(/lettre de (motivation|candidature|manifestation|soumission|presentation)|cover(ing)? letter|motivation letter|letter of (interest|motivation|intent)|lettre d.interet/, "Lettre");
  let pages = 5;
  const N = "(\\d{1,2}|deux|trois|quatre|cinq|six|sept|huit|dix|two|three|four|five|ten)";
  const p1 = t.match(new RegExp(`${N}\\s*(\\(\\d+\\)\\s*)?pages?\\s*(au\\s*)?(maximum|max|maxi)`));
  const p2 = t.match(new RegExp(`(maximum|max\\.?|ne (?:pas|doit pas) depasser|not exceed(?:ing)?|no more than)\\s*(?:de\\s*)?${N}\\s*(?:\\(\\d+\\)\\s*)?pages?`));
  const brut = p1?.[1] ?? p2?.[2];
  if (brut) {
    const n = Number(brut) || NOMBRES[brut] || 5;
    if (n >= 1 && n <= 30) { pages = n; indices.push(`Limite : ${n} pages`); }
  }
  return { lettre, offre_technique, offre_financiere, pages, indices };
}

export type OffreTechnique = {
  titre: string;
  sections: { titre: string; contenu: string }[];
  plan_travail: { activite: string; livrable: string; periode: string }[];
};
export type OffreFinanciere = {
  devise: string;
  lignes: { rubrique: string; designation: string; unite: string; quantite: number; prix_unitaire: number | null; commentaire: string }[];
  notes: string[];
};

export type Candidature = {
  pieces?: Pieces;
  offre_technique?: OffreTechnique | null;
  offre_financiere?: OffreFinanciere | null;
  langue: LangueDoc;
  cv: {
    nom: string;
    titre_cible: string;
    coordonnees: string[];
    profil: string;
    atouts: { titre: string; preuve: string }[];
    competences: { domaine: string; elements: string[] }[];
    experiences: { poste: string; organisation: string; lieu: string; periode: string; contexte: string; realisations: string[] }[];
    autres_experiences: { poste: string; organisation: string; periode: string }[];
    formation: { diplome: string; etablissement: string; annee: string }[];
    certifications: string[];
    langues: { langue: string; niveau: string }[];
    outils: string[];
  };
  lettre: {
    lieu_date: string;
    destinataire: string;
    objet: string;
    reference: string;
    corps: string;
    formule: string;
    signature: string;
  };
  adequation: { exigence: string; preuve: string; niveau: "fort" | "partiel" | "absent" }[];
  conseils: string[];
};

export type LangueDoc = "fr" | "en" | "pt" | "es";
export const LANGUES_DOCUMENTS: [string, string][] = [["auto", "Langue de l'annonce (recommandé)"], ["fr", "Français"], ["en", "English"], ["pt", "Português"], ["es", "Español"]];
export const NOM_LANGUE: Record<LangueDoc, string> = { fr: "francais", en: "anglais", pt: "portugais", es: "espagnol" };
export const langueDe = (c: { langue?: string } | null | undefined): LangueDoc => {
  const l = c?.langue;
  return l === "en" || l === "pt" || l === "es" ? l : "fr";
};

export const LIBELLES = {
  fr: { profil: "Profil", atouts: "Atouts clés pour cette mission", competences: "Compétences", experiences: "Expérience professionnelle pertinente", autres: "Autres expériences", formation: "Formation", certifications: "Certifications et formations complémentaires", langues: "Langues", outils: "Outils et logiciels",
    objet: "Objet", reference: "Référence", technique: "Offre technique", financiere: "Offre financière", plan: "Plan de travail et calendrier", cols: ["Activité", "Livrable", "Période"], colsFin: ["Rubrique", "Désignation", "Unité", "Qté", "Prix unitaire", "Total"], total: "TOTAL (tout compris)", signature: "Fait à ……………, le ……………" },
  en: { profil: "Profile", atouts: "Key strengths for this assignment", competences: "Core skills", experiences: "Relevant professional experience", autres: "Other experience", formation: "Education", certifications: "Certifications and training", langues: "Languages", outils: "Tools and software",
    objet: "Subject", reference: "Reference", technique: "Technical proposal", financiere: "Financial proposal", plan: "Work plan and schedule", cols: ["Activity", "Deliverable", "Timing"], colsFin: ["Item", "Description", "Unit", "Qty", "Unit price", "Total"], total: "TOTAL (all inclusive)", signature: "Place and date: ……………" },
  pt: { profil: "Perfil", atouts: "Pontos fortes para esta missão", competences: "Competências", experiences: "Experiência profissional relevante", autres: "Outras experiências", formation: "Formação académica", certifications: "Certificações e formações complementares", langues: "Línguas", outils: "Ferramentas e software",
    objet: "Assunto", reference: "Referência", technique: "Proposta técnica", financiere: "Proposta financeira", plan: "Plano de trabalho e calendário", cols: ["Atividade", "Produto", "Período"], colsFin: ["Rubrica", "Designação", "Unidade", "Qtd", "Preço unitário", "Total"], total: "TOTAL (tudo incluído)", signature: "Local e data: ……………" },
  es: { profil: "Perfil", atouts: "Fortalezas clave para esta misión", competences: "Competencias", experiences: "Experiencia profesional relevante", autres: "Otras experiencias", formation: "Formación", certifications: "Certificaciones y formación complementaria", langues: "Idiomas", outils: "Herramientas y software",
    objet: "Asunto", reference: "Referencia", technique: "Propuesta técnica", financiere: "Propuesta financiera", plan: "Plan de trabajo y calendario", cols: ["Actividad", "Producto", "Periodo"], colsFin: ["Rubro", "Descripción", "Unidad", "Cant.", "Precio unitario", "Total"], total: "TOTAL (todo incluido)", signature: "Lugar y fecha: ……………" },
} as const;

const esc = (t: string) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
export const paragraphes = (t: string) => String(t ?? "").split(/\n{2,}|\n/).map((p) => p.trim()).filter(Boolean);

// Document Word (HTML lu par Word, LibreOffice et Google Docs) : entierement modifiable par l'expert.
export const montantFr = (n: number) => n.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
export function totalLigne(l: OffreFinanciere["lignes"][number], prix?: number | null) {
  const pu = prix ?? l.prix_unitaire;
  return pu == null ? null : pu * (Number(l.quantite) || 0);
}

export function documentWord(c: Candidature, doc: "cv" | "lettre" | "technique" | "financiere", prix: (number | null)[] = []): string {
  const L = LIBELLES[langueDe(c)];
  const s = c.cv;
  const titre = (t: string) => `<h2 style="font-family:Calibri,Arial;font-size:12pt;color:#0b2a5b;text-transform:uppercase;letter-spacing:1pt;border-bottom:1.5pt solid #f7891f;padding-bottom:2pt;margin:14pt 0 6pt">${esc(t)}</h2>`;
  let corps = "";
  if (doc === "cv") {
    corps += `<p style="font-family:Calibri,Arial;font-size:22pt;font-weight:bold;color:#0b2a5b;margin:0">${esc(s.nom)}</p>
<p style="font-family:Calibri,Arial;font-size:13pt;color:#c2620a;margin:2pt 0 4pt">${esc(s.titre_cible)}</p>
<p style="font-family:Calibri,Arial;font-size:9.5pt;color:#555;margin:0 0 6pt">${s.coordonnees.map(esc).join(" &nbsp;|&nbsp; ")}</p>`;
    corps += titre(L.profil) + `<p style="margin:0">${esc(s.profil)}</p>`;
    if (s.atouts.length) corps += titre(L.atouts) + `<ul style="margin:0">${s.atouts.map((a) => `<li style="margin-bottom:3pt"><b>${esc(a.titre)}</b> : ${esc(a.preuve)}</li>`).join("")}</ul>`;
    if (s.competences.length) corps += titre(L.competences) + s.competences.map((g) => `<p style="margin:0 0 3pt"><b>${esc(g.domaine)}</b> : ${g.elements.map(esc).join(" · ")}</p>`).join("");
    if (s.experiences.length) corps += titre(L.experiences) + s.experiences.map((e) => `
<table style="width:100%;border-collapse:collapse;margin-top:6pt"><tr>
<td style="font-family:Calibri,Arial;font-size:11pt"><b>${esc(e.poste)}</b> · ${esc(e.organisation)}${e.lieu ? `, ${esc(e.lieu)}` : ""}</td>
<td style="font-family:Calibri,Arial;font-size:10pt;color:#555;text-align:right;white-space:nowrap">${esc(e.periode)}</td></tr></table>
${e.contexte ? `<p style="margin:1pt 0 2pt;font-style:italic;color:#444">${esc(e.contexte)}</p>` : ""}
<ul style="margin:0">${e.realisations.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>`).join("");
    if (s.autres_experiences.length) corps += titre(L.autres) + s.autres_experiences.map((e) => `<p style="margin:0 0 2pt">${esc(e.periode)} : <b>${esc(e.poste)}</b>, ${esc(e.organisation)}</p>`).join("");
    if (s.formation.length) corps += titre(L.formation) + s.formation.map((f) => `<p style="margin:0 0 2pt">${esc(f.annee)} : <b>${esc(f.diplome)}</b>, ${esc(f.etablissement)}</p>`).join("");
    if (s.certifications.length) corps += titre(L.certifications) + `<ul style="margin:0">${s.certifications.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
    if (s.langues.length) corps += titre(L.langues) + `<p style="margin:0">${s.langues.map((l) => `<b>${esc(l.langue)}</b> : ${esc(l.niveau)}`).join(" &nbsp;·&nbsp; ")}</p>`;
    if (s.outils.length) corps += titre(L.outils) + `<p style="margin:0">${s.outils.map(esc).join(" · ")}</p>`;
  } else if (doc === "technique" && c.offre_technique) {
    const t = c.offre_technique;
    corps += `<p style="font-family:Calibri,Arial;font-size:9.5pt;color:#555;margin:0">${esc(s.nom)}</p>
<p style="font-family:Calibri,Arial;font-size:18pt;font-weight:bold;color:#0b2a5b;margin:4pt 0 2pt">${L.technique}</p>
<p style="font-family:Calibri,Arial;font-size:12pt;color:#c2620a;margin:0 0 8pt">${esc(t.titre)}</p>`;
    t.sections.forEach((x, i) => { corps += titre(`${i + 1}. ${x.titre}`) + paragraphes(x.contenu).map((p) => /^[-•]\s/.test(p) ? `<p style="margin:0 0 2pt 12pt">• ${esc(p.replace(/^[-•]\s*/, ""))}</p>` : `<p style="margin:0 0 5pt;text-align:justify">${esc(p)}</p>`).join(""); });
    if (t.plan_travail.length) corps += titre(L.plan) + `<table style="width:100%;border-collapse:collapse;font-size:9.5pt"><tr>${L.cols.map((h) => `<th style="background:#0b2a5b;color:#fff;padding:4pt;text-align:left">${h}</th>`).join("")}</tr>${t.plan_travail.map((r) => `<tr><td style="border:0.5pt solid #ccc;padding:4pt">${esc(r.activite)}</td><td style="border:0.5pt solid #ccc;padding:4pt">${esc(r.livrable)}</td><td style="border:0.5pt solid #ccc;padding:4pt">${esc(r.periode)}</td></tr>`).join("")}</table>`;
  } else if (doc === "financiere" && c.offre_financiere) {
    const f = c.offre_financiere;
    let total = 0, complet = true;
    const lignes = f.lignes.map((l, i) => {
      const pu = prix[i] ?? l.prix_unitaire; const tl = totalLigne(l, pu);
      if (tl == null) complet = false; else total += tl;
      return `<tr><td style="border:0.5pt solid #ccc;padding:4pt">${esc(l.rubrique)}</td><td style="border:0.5pt solid #ccc;padding:4pt">${esc(l.designation)}${l.commentaire ? `<br><span style="color:#666;font-size:8.5pt">${esc(l.commentaire)}</span>` : ""}</td><td style="border:0.5pt solid #ccc;padding:4pt">${esc(l.unite)}</td><td style="border:0.5pt solid #ccc;padding:4pt;text-align:right">${montantFr(Number(l.quantite) || 0)}</td><td style="border:0.5pt solid #ccc;padding:4pt;text-align:right">${pu == null ? "[À COMPLÉTER]" : montantFr(pu)}</td><td style="border:0.5pt solid #ccc;padding:4pt;text-align:right">${tl == null ? "[À COMPLÉTER]" : montantFr(tl)}</td></tr>`;
    }).join("");
    corps += `<p style="font-family:Calibri,Arial;font-size:9.5pt;color:#555;margin:0">${esc(s.nom)}</p>
<p style="font-family:Calibri,Arial;font-size:18pt;font-weight:bold;color:#0b2a5b;margin:4pt 0 10pt">${L.financiere} (${esc(f.devise)})</p>
<table style="width:100%;border-collapse:collapse;font-size:9.5pt"><tr>${L.colsFin.map((h) => `<th style="background:#0b2a5b;color:#fff;padding:4pt;text-align:left">${h}</th>`).join("")}</tr>${lignes}
<tr><td colspan="5" style="border:0.5pt solid #ccc;padding:5pt;text-align:right"><b>${L.total}</b></td><td style="border:0.5pt solid #ccc;padding:5pt;text-align:right"><b>${complet ? `${montantFr(total)} ${esc(f.devise)}` : "[À COMPLÉTER]"}</b></td></tr></table>
${f.notes.length ? `<ul style="margin:10pt 0 0;font-size:9.5pt">${f.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>` : ""}
<p style="margin:28pt 0 0">${L.signature}<br><br><b>${esc(s.nom)}</b></p>`;
  } else {
    const l = c.lettre;
    corps += `<p style="margin:0"><b>${esc(s.nom)}</b><br>${s.coordonnees.map(esc).join("<br>")}</p>
<p style="margin:18pt 0 0;text-align:right">${esc(l.lieu_date)}</p>
<p style="margin:12pt 0 0">${paragraphes(l.destinataire).map(esc).join("<br>")}</p>
<p style="margin:16pt 0 0"><b>${L.objet} : ${esc(l.objet)}</b>${l.reference ? `<br>${L.reference} : ${esc(l.reference)}` : ""}</p>
${paragraphes(l.corps).map((p) => `<p style="margin:10pt 0 0;text-align:justify">${esc(p)}</p>`).join("")}
<p style="margin:12pt 0 0">${esc(l.formule)}</p>
<p style="margin:28pt 0 0"><b>${esc(l.signature)}</b></p>`;
  }
  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8">
<style>@page { size: 21cm 29.7cm; margin: 1.8cm 1.9cm; } body { font-family: Calibri, Arial, sans-serif; font-size: 10.5pt; line-height: 1.35; color: #1d2433; } li { margin-bottom: 2pt; }</style>
</head><body>${corps}</body></html>`;
}
