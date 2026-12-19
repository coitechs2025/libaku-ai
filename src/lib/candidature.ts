// Dossier de candidature d'un expert : CV adapte a une offre precise + lettre de motivation.
// Genere par l'IA a partir du CV original (jamais invente), relu par l'expert avant envoi.

export const SEUIL_CANDIDATURE = 50;

export type Candidature = {
  langue: "fr" | "en";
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

export const LIBELLES = {
  fr: { profil: "Profil", atouts: "Atouts clés pour cette mission", competences: "Compétences", experiences: "Expérience professionnelle pertinente", autres: "Autres expériences", formation: "Formation", certifications: "Certifications et formations complémentaires", langues: "Langues", outils: "Outils et logiciels" },
  en: { profil: "Profile", atouts: "Key strengths for this assignment", competences: "Core skills", experiences: "Relevant professional experience", autres: "Other experience", formation: "Education", certifications: "Certifications and training", langues: "Languages", outils: "Tools and software" },
} as const;

const esc = (t: string) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
export const paragraphes = (t: string) => String(t ?? "").split(/\n{2,}|\n/).map((p) => p.trim()).filter(Boolean);

// Document Word (HTML lu par Word, LibreOffice et Google Docs) : entierement modifiable par l'expert.
export function documentWord(c: Candidature, doc: "cv" | "lettre"): string {
  const L = LIBELLES[c.langue === "en" ? "en" : "fr"];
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
  } else {
    const l = c.lettre;
    corps += `<p style="margin:0"><b>${esc(s.nom)}</b><br>${s.coordonnees.map(esc).join("<br>")}</p>
<p style="margin:18pt 0 0;text-align:right">${esc(l.lieu_date)}</p>
<p style="margin:12pt 0 0">${paragraphes(l.destinataire).map(esc).join("<br>")}</p>
<p style="margin:16pt 0 0"><b>${c.langue === "en" ? "Subject" : "Objet"} : ${esc(l.objet)}</b>${l.reference ? `<br>${c.langue === "en" ? "Reference" : "Référence"} : ${esc(l.reference)}` : ""}</p>
${paragraphes(l.corps).map((p) => `<p style="margin:10pt 0 0;text-align:justify">${esc(p)}</p>`).join("")}
<p style="margin:12pt 0 0">${esc(l.formule)}</p>
<p style="margin:28pt 0 0"><b>${esc(l.signature)}</b></p>`;
  }
  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8">
<style>@page { size: 21cm 29.7cm; margin: 1.8cm 1.9cm; } body { font-family: Calibri, Arial, sans-serif; font-size: 10.5pt; line-height: 1.35; color: #1d2433; } li { margin-bottom: 2pt; }</style>
</head><body>${corps}</body></html>`;
}
