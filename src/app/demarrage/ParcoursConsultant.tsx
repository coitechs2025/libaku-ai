"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { SceneAnimee } from "@/components/SceneAnimee";
import { LogoImage } from "@/components/Logo";
import { SECTEURS } from "@/lib/secteurs";
import { creerConsultant, finaliserConsultant, lireCV } from "../consultant";
import { INTERETS, INTERETS_PAR_DEFAUT, PROFILS_INDIVIDUELS, type Interet, type ProfilIndividuel } from "@/lib/individus";

const ETAPES = [
  { n: "01", t: "L'essentiel", s: "Une minute, sans CV" },
  { n: "02", t: "Pour aller plus loin", s: "Facultatif" },
];
const PAYS: [string, string][] = [
  ["CD", "RDC"], ["CG", "Congo-Brazzaville"], ["RW", "Rwanda"], ["BI", "Burundi"], ["UG", "Ouganda"], ["KE", "Kenya"],
  ["TZ", "Tanzanie"], ["CM", "Cameroun"], ["CF", "Centrafrique"], ["AO", "Angola"], ["ZM", "Zambie"], ["SN", "Sénégal"],
  ["CI", "Côte d'Ivoire"], ["BE", "Belgique"], ["FR", "France"],
];
const LANGUES = ["Français", "Anglais", "Lingala", "Swahili", "Kikongo", "Tshiluba", "Portugais", "Espagnol", "Arabe"];

export function ParcoursConsultant({ publicVise = "consultant", nomInitial, emailInitial, dejaInscrit }: { publicVise?: "consultant" | "academique"; nomInitial: string; emailInitial: string; dejaInscrit: number }) {
  const router = useRouter();
  const academique = publicVise === "academique";
  const [profilIndividuel, setProfilIndividuel] = useState<ProfilIndividuel>(academique ? "enseignant_chercheur" : "consultant");
  const [interets, setInterets] = useState<Interet[]>(INTERETS_PAR_DEFAUT[academique ? "enseignant_chercheur" : "consultant"]);
  const choisirProfil = (p: ProfilIndividuel) => { setProfilIndividuel(p); setInterets(INTERETS_PAR_DEFAUT[p]); };
  const [etape, setEtape] = useState(0);
  const [erreur, setErreur] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [lecture, setLecture] = useState(false);
  const [cv, setCv] = useState<File | null>(null);
  const [sansCV, setSansCV] = useState(false);
  const [luDepuisCV, setLuDepuisCV] = useState(false);

  const [nom, setNom] = useState(nomInitial);
  const [titre, setTitre] = useState("");
  const [email, setEmail] = useState(emailInitial);
  const [telephone, setTelephone] = useState("");
  const [ville, setVille] = useState("");
  const [pays, setPays] = useState<string[]>([]);
  const [annees, setAnnees] = useState("");
  const [langues, setLangues] = useState<string[]>([]);
  const [formation, setFormation] = useState<string[]>([]);
  const [saisieFormation, setSaisieFormation] = useState("");
  const [secteurs, setSecteurs] = useState<string[]>([]);
  const [motsCles, setMotsCles] = useState<string[]>([]);
  const [saisieMot, setSaisieMot] = useState("");
  const [resume, setResume] = useState("");

  const bascule = (liste: string[], v: string) => (liste.includes(v) ? liste.filter((x) => x !== v) : [...liste, v]);

  async function choisirCV(f: File | null) {
    setErreur("");
    if (!f) return;
    if (!f.name.toLowerCase().endsWith(".pdf")) { setErreur("Le CV doit être un fichier PDF."); return; }
    if (f.size > 5 * 1024 * 1024) { setErreur("Le CV dépasse 5 Mo."); return; }
    setCv(f);
    setLecture(true);
    const fd = new FormData();
    fd.append("cv", f);
    let r: Awaited<ReturnType<typeof lireCV>>;
    try { r = await lireCV(fd); }
    catch { r = { erreur: "Lecture du CV impossible pour le moment. Vous pouvez continuer et remplir les champs vous-même." }; }
    setLecture(false);
    if (r.erreur || !r.extrait) { setErreur(`${r.erreur ?? "Lecture impossible."} Cliquez sur « Continuer » pour compléter à la main.`); return; }
    const x = r.extrait;
    if (x.nom) setNom(x.nom);
    if (x.titre) setTitre(x.titre);
    if (x.email) setEmail(x.email);
    if (x.telephone) setTelephone(x.telephone);
    if (x.ville) setVille(x.ville);
    if (x.pays.length) setPays(x.pays);
    if (x.annees !== null) setAnnees(String(x.annees));
    if (x.langues.length) setLangues(x.langues);
    if (x.formation.length) setFormation(x.formation);
    if (x.secteurs.length) setSecteurs(x.secteurs);
    if (x.motsCles.length) setMotsCles(x.motsCles);
    if (x.resume) setResume(x.resume);
    setLuDepuisCV(true);
  }

  // Une seule exigence : l'essentiel (nom, metier, ce que l'on cherche, un contact). Tout le reste est facultatif.
  const manque = !nom.trim() ? "votre nom complet" : !titre.trim() ? (academique ? "votre statut ou domaine (ex. Doctorant en santé publique)" : "votre métier (ex. Expert en suivi-évaluation)")
    : interets.length === 0 ? "au moins un type d'opportunité recherché" : !email.trim() && !telephone.trim() ? "un e-mail ou un numéro WhatsApp" : "";
  void sansCV; void setSansCV;

  async function suivant(creer: boolean) {
    if (manque) { setErreur(`Il manque ${manque}.`); setEtape(0); return; }
    setErreur("");
    if (!creer) { setEtape(1); return; }
    setEnvoi(true);
    // Sans mots-cles saisis, le metier et les domaines en tiennent lieu (le recruteur IA lit aussi le titre).
    const enCoursMots = saisieMot.split(/[,;]/).map((x) => x.trim()).filter(Boolean);
    const tousMots = [...motsCles, ...enCoursMots.filter((x) => !motsCles.includes(x))];
    const toutesFormations = saisieFormation.trim() ? [...formation, saisieFormation.trim()] : formation;
    const mots = tousMots.length ? tousMots : [titre.trim(), ...secteurs].filter(Boolean);
    const r = await creerConsultant({
      nom, titre, telephone, email, ville, pays, annees: annees ? Number(annees) : null,
      langues, formation: toutesFormations, secteurs, motsCles: mots, resume, profilIndividuel, interets,
    });
    if (r.erreur || !r.orgId) { setEnvoi(false); setErreur(r.erreur ?? "Création impossible."); return; }
    let chemin: string | null = null;
    if (cv) {
      chemin = `${r.orgId}/cv.pdf`;
      const { error } = await createClient().storage.from("cv").upload(chemin, cv, { upsert: true, contentType: "application/pdf" });
      if (error) chemin = null;
    }
    try { await finaliserConsultant(r.orgId, chemin); } catch { /* le profil est cree ; la collecte suivra */ }
    router.push("/tableau-de-bord?bienvenue=1");
  }

  const completude = Math.round(([!!nom.trim(), !!titre.trim(), interets.length > 0, !!(email || telephone), !!cv || motsCles.length >= 3, langues.length > 0, formation.length > 0, !!annees].filter(Boolean).length / 8) * 100);

  return (
    <div className="pc">
      <aside className="pc-gauche">
        <SceneAnimee className="scene" intensite={0.6} />
        <div className="pc-gauche-haut">
          <div className="pc-marque"><LogoImage hauteur={38} /></div>
          <p className="pc-sur">{dejaInscrit > 0 ? `Profil n° ${dejaInscrit + 1} sur 3` : PROFILS_INDIVIDUELS.find((p) => p.code === profilIndividuel)?.nom}</p>
          <ol className="pc-rail">
            {ETAPES.map((e, i) => (
              <li key={e.n} className={i === etape ? "en-cours" : i < etape ? "fait" : ""}>
                <button type="button" onClick={() => i < etape && setEtape(i)} disabled={i > etape}>
                  <span className="pc-num">{i < etape ? "✓" : e.n}</span>
                  <span><b>{e.t}</b><small>{e.s}</small></span>
                </button>
              </li>
            ))}
          </ol>
        </div>
        <div className="pc-fiche" aria-live="polite">
          <div className="pc-fiche-tete"><span>{academique ? "FICHE PERSONNELLE" : "FICHE CONSULTANT"}</span><span>{completude}%</span></div>
          <div className="pc-jauge"><i style={{ width: `${completude}%` }} /></div>
          <h3>{nom.trim() || "Votre nom"}</h3>
          <p className="pc-fiche-sous">{titre || "Titre professionnel"}{annees ? ` · ${annees} ans d'expérience` : ""}</p>
          <p className="pc-fiche-lieu">{ville}</p>
          {secteurs.length > 0 && <div className="pc-fiche-puces">{secteurs.slice(0, 4).map((s) => <span key={s}>{s}</span>)}</div>}
          <dl className="pc-fiche-grille">
            <div><dt>Compétences</dt><dd>{motsCles.length}</dd></div>
            <div><dt>Diplômes</dt><dd>{formation.length}</dd></div>
            <div><dt>Langues</dt><dd>{langues.length}</dd></div>
            <div><dt>Pays</dt><dd>{pays.length}</dd></div>
          </dl>
        </div>
      </aside>

      <main className="pc-droite">
        <div className="pc-mobile-progression" aria-hidden="true">{ETAPES.map((e, i) => <i key={e.n} className={i <= etape ? "on" : ""} />)}</div>
        <div className="pc-contenu">
          <p className="pc-etape">Étape {etape + 1} sur {ETAPES.length}</p>

          {etape === 0 && (
            <section>
              <h1 className="pc-titre">Votre profil en <em>une minute</em>.</h1>
              <p className="pc-intro">
                {academique
                  ? <>Dites-nous qui vous êtes et ce que vous cherchez : Libaku vous enverra les <b>bourses, appels de recherche et fellowships</b> qui vous correspondent.</>
                  : <>Dites-nous votre métier et ce que vous cherchez : Libaku vous enverra les <b>missions de consultance</b> qui vous correspondent.</>} Pas besoin de CV pour commencer.
              </p>
              <div className="pc-bloc"><label className="pc-label" htmlFor="c-nom">Nom complet</label>
                <input id="c-nom" className="pc-grand" value={nom} onChange={(e) => setNom(e.target.value)} autoComplete="name" /></div>
              <div className="pc-bloc"><label className="pc-label" htmlFor="c-titre">{academique ? "Statut et domaine" : "Votre métier"}</label>
                <input id="c-titre" value={titre} onChange={(e) => setTitre(e.target.value)} placeholder={academique ? "Ex. Doctorant en santé publique, Enseignant en géologie" : "Ex. Expert en suivi-évaluation, Juriste en droit des affaires"} /></div>
              <fieldset className="pc-bloc"><legend className="pc-label">Je suis</legend>
                <div className="pc-puces">{PROFILS_INDIVIDUELS.map((p) => (
                  <button type="button" key={p.code} className={profilIndividuel === p.code ? "pc-puce on" : "pc-puce"} aria-pressed={profilIndividuel === p.code} onClick={() => choisirProfil(p.code)} title={p.aide}>{p.nom}</button>
                ))}</div>
              </fieldset>
              <fieldset className="pc-bloc"><legend className="pc-label">Je recherche <span className="pc-option">plusieurs choix possibles</span></legend>
                <div className="pc-choix-interets">{INTERETS.map((i) => (
                  <button type="button" key={i.code} className={interets.includes(i.code) ? "pc-interet on" : "pc-interet"} aria-pressed={interets.includes(i.code)}
                    onClick={() => setInterets(interets.includes(i.code) ? interets.filter((x) => x !== i.code) : [...interets, i.code])}>
                    <b>{i.nom}</b><small>{i.aide}</small>
                  </button>
                ))}</div>
              </fieldset>
              <fieldset className="pc-bloc"><legend className="pc-label">{academique ? "Pays qui vous intéressent" : "Pays où vous voulez des missions"} <span className="pc-option">aucun choix = tous les pays</span></legend>
                <div className="pc-puces">{PAYS.map(([c, n]) => <button type="button" key={c} className={pays.includes(c) ? "pc-puce on" : "pc-puce"} aria-pressed={pays.includes(c)} onClick={() => setPays(bascule(pays, c))}>{n}</button>)}</div>
              </fieldset>
              <div className="pc-colonnes">
                <div className="pc-bloc"><label className="pc-label" htmlFor="c-email">E-mail pour les alertes</label>
                  <input id="c-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
                <div className="pc-bloc"><label className="pc-label" htmlFor="c-tel">WhatsApp <span className="pc-option">facultatif</span></label>
                  <input id="c-tel" inputMode="tel" value={telephone} onChange={(e) => setTelephone(e.target.value)} placeholder="+243…" /></div>
              </div>
              <label className={`cv-depot cv-depot-option ${lecture ? "en-cours" : ""}`}>
                <input type="file" accept="application/pdf,.pdf" onChange={(e) => choisirCV(e.target.files?.[0] ?? null)} disabled={lecture} />
                <span className="cv-depot-icone" aria-hidden="true">PDF</span>
                <b>{lecture ? "Lecture de votre CV…" : luDepuisCV && cv ? `CV lu ✓ ${cv.name}` : "Facultatif : ajouter mon CV (PDF)"}</b>
                <small>{luDepuisCV ? `${motsCles.length} compétences et ${formation.length} diplômes repris. Vérifiez-les avec « Ajouter des détails ».` : "Des offres plus précises et un CV adapté à chaque offre. Vous pourrez aussi l'ajouter plus tard."}</small>
              </label>
            </section>
          )}

          {etape === 1 && (
            <section>
              <h1 className="pc-titre">Pour aller <em>plus loin</em>.</h1>
              <p className="pc-intro">{luDepuisCV ? "Voici ce que nous avons lu dans votre CV. Corrigez ou complétez si besoin." : "Tout est facultatif : chaque détail rend vos offres plus précises."}</p>
              <div className="pc-colonnes">
                <div className="pc-bloc"><label className="pc-label" htmlFor="c-annees">Années d'expérience</label>
                  <input id="c-annees" inputMode="numeric" value={annees} onChange={(e) => setAnnees(e.target.value.replace(/\D/g, "").slice(0, 2))} /></div>
                <div className="pc-bloc"><label className="pc-label" htmlFor="c-ville">Ville</label>
                  <input id="c-ville" value={ville} onChange={(e) => setVille(e.target.value)} /></div>
              </div>
              <div className="pc-bloc">
                <span className="pc-label">Compétences et mots-clés ({motsCles.length})</span>
                <div className="pc-puces">{motsCles.map((m) => <button type="button" key={m} className="pc-puce on" onClick={() => setMotsCles(motsCles.filter((x) => x !== m))} aria-label={`Retirer ${m}`}>{m} ×</button>)}</div>
                <input value={saisieMot} onChange={(e) => {
                    // Sur telephone, la virgule ou le point-virgule valide la competence (la touche Entree n'est pas toujours transmise).
                    const v = e.target.value;
                    if (/[,;]/.test(v)) {
                      const nouveaux = v.split(/[,;]/).map((x) => x.trim()).filter(Boolean);
                      const dernier = /[,;]\s*$/.test(v) ? "" : nouveaux.pop() ?? "";
                      setMotsCles((l) => [...l, ...nouveaux.filter((x) => !l.includes(x))]);
                      setSaisieMot(dernier);
                    } else setSaisieMot(v);
                  }} onBlur={() => { const v = saisieMot.trim(); if (v) { setMotsCles((l) => (l.includes(v) ? l : [...l, v])); setSaisieMot(""); } }}
                  enterKeyHint="done" placeholder="Ex. KoboToolbox, évaluation finale, SIG (séparez par des virgules)"
                  onKeyDown={(e) => { if ((e.key === "Enter" || e.key === ",") && saisieMot.trim()) { e.preventDefault(); if (!motsCles.includes(saisieMot.trim())) setMotsCles([...motsCles, saisieMot.trim()]); setSaisieMot(""); } }} style={{ marginTop: 10 }} />
              </div>
              <div className="pc-bloc">
                <label className="pc-label" htmlFor="c-secteur">{academique ? "Domaines d'études ou de recherche" : "Domaines d'expertise"}</label>
                <div className="pc-puces">{secteurs.map((s) => <button type="button" key={s} className="pc-puce on" onClick={() => setSecteurs(secteurs.filter((x) => x !== s))}>{s} ×</button>)}</div>
                <select id="c-secteur" value="" onChange={(e) => e.target.value && !secteurs.includes(e.target.value) && setSecteurs([...secteurs, e.target.value])} style={{ marginTop: 10 }}>
                  <option value="">Ajouter un domaine…</option>
                  {SECTEURS.filter((s) => !secteurs.includes(s.v)).map((s) => <option key={s.v} value={s.v}>{s.v}</option>)}
                </select>
              </div>
              <fieldset className="pc-bloc"><legend className="pc-label">Langues</legend>
                <div className="pc-puces">{LANGUES.map((l) => <button type="button" key={l} className={langues.includes(l) ? "pc-puce on" : "pc-puce"} aria-pressed={langues.includes(l)} onClick={() => setLangues(bascule(langues, l))}>{l}</button>)}</div>
              </fieldset>
              <div className="pc-bloc">
                <span className="pc-label">Formation et diplômes</span>
                <ul className="cv-liste">
                  {formation.map((f, i) => <li key={i}><span>{f}</span><button type="button" onClick={() => setFormation(formation.filter((_, j) => j !== i))} aria-label={`Retirer ${f}`}>×</button></li>)}
                </ul>
                <div style={{ display: "flex", gap: 8 }}>
                  <input value={saisieFormation} onChange={(e) => setSaisieFormation(e.target.value)} placeholder="Ex. Master en statistique, Université de Kinshasa (2012)" style={{ flex: 1 }}
                    onKeyDown={(e) => { if (e.key === "Enter" && saisieFormation.trim()) { e.preventDefault(); setFormation([...formation, saisieFormation.trim()]); setSaisieFormation(""); } }} />
                  <button type="button" className="pc-retour" onClick={() => { if (saisieFormation.trim()) { setFormation([...formation, saisieFormation.trim()]); setSaisieFormation(""); } }}>Ajouter</button>
                </div>
              </div>
              <div className="pc-bloc"><label className="pc-label" htmlFor="c-resume">Résumé du profil</label>
                <textarea id="c-resume" rows={4} maxLength={1500} value={resume} onChange={(e) => setResume(e.target.value)} /></div>
            </section>
          )}

          {erreur && <p className="pc-erreur" role="alert">{erreur}</p>}
        </div>

        <div className="pc-barre">
          {etape === 0
            ? <button type="button" className="pc-retour" onClick={() => suivant(false)} disabled={envoi || lecture}>Ajouter des détails</button>
            : <button type="button" className="pc-retour" onClick={() => { setErreur(""); setEtape(0); }} disabled={envoi}>Retour</button>}
          <button type="button" className="pc-suivant" onClick={() => suivant(true)} disabled={envoi || lecture}>
            {envoi ? "Création de votre profil…" : "Créer mon profil"}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </button>
        </div>
      </main>
    </div>
  );
}
