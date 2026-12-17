// Lecture d'un CV (texte extrait du PDF) sans IA : regles simples et robustes.
// Le consultant verifie et corrige ensuite chaque champ pre-rempli.
import { SECTEURS } from "./secteurs";

export type CVExtrait = {
  nom: string;
  titre: string;
  email: string;
  telephone: string;
  ville: string;
  pays: string[];
  annees: number | null;
  langues: string[];
  formation: string[];
  secteurs: string[];
  motsCles: string[];
  resume: string;
};

const sansAccent = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const VILLES = ["Kinshasa", "Lubumbashi", "Goma", "Bukavu", "Kisangani", "Matadi", "Mbuji-Mayi", "Kananga", "Kolwezi", "Likasi", "Kikwit", "Mbandaka", "Bunia", "Uvira", "Kindu", "Tshikapa", "Boma", "Kalemie", "Brazzaville", "Kigali", "Bujumbura", "Nairobi", "Kampala", "Dakar", "Abidjan", "Douala", "Yaoundé", "Paris", "Bruxelles", "Johannesburg", "Addis-Abeba", "Lomé", "Cotonou", "Bamako", "Ouagadougou", "Luanda", "Lusaka", "Dar es Salaam", "Genève", "Montréal"];

const PAYS: [RegExp, string][] = [
  [/\b(rdc|r\.d\.c|republique democratique du congo|democratic republic of (the )?congo|congo[- ]kinshasa)\b/, "CD"],
  [/\b(congo[- ]brazzaville|republique du congo)\b/, "CG"], [/\brwanda\b/, "RW"], [/\bburundi\b/, "BI"], [/\b(kenya)\b/, "KE"],
  [/\b(ouganda|uganda)\b/, "UG"], [/\b(tanzanie|tanzania)\b/, "TZ"], [/\b(cameroun|cameroon)\b/, "CM"], [/\b(senegal)\b/, "SN"],
  [/\b(cote d.ivoire|ivory coast)\b/, "CI"], [/\b(belgique|belgium)\b/, "BE"], [/\bfrance\b/, "FR"], [/\b(afrique du sud|south africa)\b/, "ZA"],
  [/\bnigeria\b/, "NG"], [/\bghana\b/, "GH"], [/\b(ethiopie|ethiopia)\b/, "ET"], [/\bmali\b/, "ML"], [/\bburkina\b/, "BF"],
  [/\bniger\b/, "NE"], [/\b(tchad|chad)\b/, "TD"], [/\b(centrafrique|central african)\b/, "CF"], [/\bangola\b/, "AO"],
  [/\b(zambie|zambia)\b/, "ZM"], [/\bmadagascar\b/, "MG"], [/\b(benin)\b/, "BJ"], [/\btogo\b/, "TG"], [/\b(guinee|guinea)\b/, "GN"],
  [/\b(gabon)\b/, "GA"], [/\b(soudan du sud|south sudan)\b/, "SS"], [/\b(mozambique)\b/, "MZ"], [/\b(malawi)\b/, "MW"], [/\b(zimbabwe)\b/, "ZW"],
];

const LANGUES: [RegExp, string][] = [
  [/\b(francais|french)\b/, "Français"], [/\b(anglais|english)\b/, "Anglais"], [/\blingala\b/, "Lingala"],
  [/\b(swahili|kiswahili)\b/, "Swahili"], [/\b(kikongo|kituba)\b/, "Kikongo"], [/\b(tshiluba|ciluba|luba)\b/, "Tshiluba"],
  [/\b(portugais|portuguese)\b/, "Portugais"], [/\b(espagnol|spanish)\b/, "Espagnol"], [/\b(allemand|german)\b/, "Allemand"],
  [/\b(arabe|arabic)\b/, "Arabe"], [/\b(kinyarwanda)\b/, "Kinyarwanda"],
];

const DIPLOME = /\b(doctorat|ph\.?\s?d|master|mast[eè]re|msc|m\.sc|mba|licence|licencie|bachelor|bsc|b\.sc|ingenieur|ingénieur|dea|dess|graduat|gradue|baccalaur|diplome|diplôme|certificat|certification)\b/i;
const TITRE = /\b(consultant|consultante|expert|experte|ingenieur|ingénieur|specialiste|spécialiste|manager|charge|chargé|chargée|analyste|coordinat|coordonnat|developpeur|développeur|geomaticien|géomaticien|economiste|économiste|juriste|medecin|médecin|chercheur|chercheuse|formateur|formatrice|gestionnaire|directeur|directrice|officer|advisor|conseiller|conseillère|evaluat|évaluat|statisticien|architecte|comptable|auditeur|auditrice)\b/i;
const ENTETES_RESUME = /^(profil|profil professionnel|resume|résumé|summary|professional summary|a propos|à propos|about me|objectif|presentation|présentation)\b/i;

// Titre de rubrique d'un CV (« I. IDENTITÉ », « 2. Formation », « EXPÉRIENCES PROFESSIONNELLES »…) : jamais un nom.
const RUBRIQUES = /^(identit|etat civil|état civil|renseignements|informations personnelles|personal|coordonn|formation|education|études|etudes|parcours|experience|expérience|competence|compétence|skills|langue|language|reference|référence|objectif|profil|loisirs|centres? d.int|hobbies|publications?|distinctions?|certifications?|aptitudes|connaissances|realisations|réalisations|projets|activites|activités|divers|annexes?|curriculum)/i;
function estRubrique(ligne: string) {
  const l = ligne.trim();
  if (/^([IVXLC]+|\d{1,2}|[A-H])\s*[.)\-–:]\s*\S/.test(l)) return true; // numerotation : I. / 2) / A -
  const sansNum = l.replace(/^([IVXLC]+|\d{1,2}|[A-H])\s*[.)\-–:]\s*/, "");
  return RUBRIQUES.test(sansAccent(sansNum)) || RUBRIQUES.test(sansNum);
}

export function analyserCV(texteBrut: string): CVExtrait {
  const texte = texteBrut.replace(/ /g, " ").replace(/[ \t]+/g, " ");
  const lignes = texte.split(/\n/).map((l) => l.trim()).filter(Boolean);
  const norm = sansAccent(texte);

  const email = (texte.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/) ?? [""])[0];
  const telephone = ((texte.match(/(\+?243|00243|\b0)[\s.-]?\d{2,3}[\s.-]?\d{3}[\s.-]?\d{3,4}/) ?? texte.match(/\+\d[\d\s.-]{7,16}\d/)) ?? [""])[0].replace(/[\s.-]/g, "");

  // Nom : d'abord les champs explicites (« Nom : … », « Prénom : … »), frequents dans les CV francophones ;
  // sinon la premiere ligne courte de 2 a 5 mots qui n'est ni un titre de rubrique, ni un contact.
  const debut = lignes.slice(0, 15);
  const champ = (motif: RegExp) => {
    for (const l of lignes.slice(0, 40)) {
      const m = l.match(motif);
      if (m && m[1] && !/[\d@]/.test(m[1]) && m[1].trim().length >= 2 && m[1].trim().length <= 60) return m[1].trim().replace(/[.;,]+$/, "");
    }
    return "";
  };
  const nomComplet = champ(/^(?:noms?\s+(?:et|&)\s+pr[ée]noms?|nom\s+complet|full\s+name|name)\s*[:\-–]\s*(.+)$/i);
  const nomFamille = champ(/^(?:noms?|nom\s+de\s+famille|surname|last\s+name)\s*[:\-–]\s*(.+)$/i);
  const prenom = champ(/^(?:pr[ée]noms?|post-?noms?|first\s+name|given\s+names?)\s*[:\-–]\s*(.+)$/i);
  const nomChamps = nomComplet || [prenom, nomFamille].filter(Boolean).join(" ");
  const nom = nomChamps || (debut.find((l) => {
    const mots = l.split(/\s+/);
    return mots.length >= 2 && mots.length <= 5 && l.length <= 50 && !/[\d@:/|]/.test(l)
      && !estRubrique(l)
      && !/\b(curriculum|vitae|cv|resume|profil|adresse|address|contact)\b/i.test(l);
  }) ?? "");
  const titre = debut.find((l) => l !== nom && TITRE.test(l) && l.length <= 110 && !/@/.test(l)) ?? "";

  const ville = VILLES.find((v) => norm.includes(sansAccent(v))) ?? "";
  const pays = [...new Set(PAYS.filter(([re]) => re.test(norm)).map(([, c]) => c))].slice(0, 8);
  const langues = LANGUES.filter(([re]) => re.test(norm)).map(([, l]) => l);

  // Annees d'experience : mention explicite, sinon premiere annee des periodes professionnelles.
  let annees: number | null = null;
  const explicite = norm.match(/(\d{1,2})\s*\+?\s*(ans|annees|years)\s+(d.?experience|of experience|d.?experiences)/);
  if (explicite) annees = Number(explicite[1]);
  else {
    const anneeCourante = new Date().getFullYear();
    const debuts: number[] = [];
    for (const l of lignes) {
      if (DIPLOME.test(l)) continue;
      const m = l.match(/\b(19[89]\d|20[0-4]\d)\s*[-–—à]+\s*(19[89]\d|20[0-4]\d|present|présent|aujourd.hui|ce jour|date|now|current|en cours)/i);
      if (m) debuts.push(Number(m[1]));
    }
    if (debuts.length) annees = Math.max(0, Math.min(45, anneeCourante - Math.min(...debuts)));
  }

  const formation = [...new Set(lignes.filter((l) => DIPLOME.test(l) && l.length >= 6 && l.length <= 160).map((l) => l.replace(/^[•\-–*·]\s*/, "")))].slice(0, 8);

  // Secteurs et mots-cles du referentiel Libaku presents dans le CV.
  const trouves = new Map<string, number>();
  const motsCles = new Set<string>();
  for (const s of SECTEURS) {
    for (const m of s.motsCles) {
      const k = sansAccent(m);
      if (k.length > 2 && new RegExp(`\\b${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(norm)) {
        motsCles.add(m);
        trouves.set(s.v, (trouves.get(s.v) ?? 0) + 1);
      }
    }
  }
  const secteurs = [...trouves.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([v]) => v);

  // Resume : paragraphe qui suit un intitule « Profil / Resume / Summary ».
  let resume = "";
  const i = lignes.findIndex((l) => ENTETES_RESUME.test(sansAccent(l)) && l.length < 40);
  if (i >= 0) {
    // On s'arrete a l'intitule suivant (ligne courte ecrite en majuscules).
    const entete = (l: string) => l.length < 45 && /[A-ZÀ-Ý]/.test(l) && l === l.toUpperCase();
    const suite: string[] = [];
    for (const l of lignes.slice(i + 1, i + 8)) { if (entete(l)) break; suite.push(l); }
    resume = suite.join(" ").slice(0, 600);
  }

  return { nom, titre, email, telephone, ville, pays, annees, langues, formation, secteurs, motsCles: [...motsCles].slice(0, 20), resume };
}

// Texte d'un PDF (cote serveur).
export async function texteDuPdf(octets: Uint8Array): Promise<string> {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(octets);
  const { text } = await extractText(pdf, { mergePages: false });
  const pages = Array.isArray(text) ? text : [String(text ?? "")];
  return pages.join("\n").replace(/\r/g, "").slice(0, 60_000);
}
