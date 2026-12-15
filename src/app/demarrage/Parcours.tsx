"use client";

import { useMemo, useState, useTransition } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { creerEntrepriseComplete, type ProfilComplet } from "../actions";
import { Marque } from "@/components/Logo";
import { SceneAnimee } from "@/components/SceneAnimee";

/* ------------------------------------------------------------------ */
/* Referentiels                                                        */
/* ------------------------------------------------------------------ */

const TYPES = [
  { v: "entreprise", t: "Entreprise / PME", d: "Société commerciale, fournisseur, prestataire" },
  { v: "cabinet", t: "Cabinet de conseil", d: "Études, consultance, bureau d'ingénierie" },
  { v: "ong", t: "ONG / ASBL", d: "Association, fondation, organisation de terrain" },
  { v: "startup", t: "Startup", d: "Jeune entreprise innovante, solution digitale" },
  { v: "universite", t: "Université / recherche", d: "Institut, centre de recherche, école" },
];

const STATUTS = ["SARL", "SARLU", "SA", "SAS", "Établissement", "ASBL", "Coopérative", "GIE", "Autre"];
const EFFECTIFS = ["1 – 10", "11 – 50", "51 – 200", "Plus de 200"];
const PROVINCES = [
  "Kinshasa", "Kongo-Central", "Kwango", "Kwilu", "Mai-Ndombe", "Kasaï", "Kasaï-Central", "Kasaï-Oriental",
  "Lomami", "Sankuru", "Maniema", "Sud-Kivu", "Nord-Kivu", "Ituri", "Haut-Uele", "Bas-Uele", "Tshopo",
  "Nord-Ubangi", "Sud-Ubangi", "Mongala", "Équateur", "Tshuapa", "Tanganyika", "Haut-Lomami", "Lualaba", "Haut-Katanga",
];

type Secteur = { v: string; motsCles: string[] };
const GROUPES_SECTEURS: { titre: string; secteurs: Secteur[] }[] = [
  {
    titre: "Services & conseil",
    secteurs: [
      { v: "Conseil & études", motsCles: ["étude", "consultance", "audit", "assistance technique"] },
      { v: "Suivi-évaluation & données", motsCles: ["suivi-évaluation", "collecte de données", "enquête", "évaluation"] },
      { v: "Juridique, fiscal & comptable", motsCles: ["juridique", "comptabilité", "audit financier", "fiscalité"] },
      { v: "Ressources humaines & recrutement", motsCles: ["recrutement", "ressources humaines", "gestion du personnel"] },
      { v: "Formation & renforcement des capacités", motsCles: ["formation", "renforcement des capacités", "coaching"] },
      { v: "Communication & médias", motsCles: ["communication", "sensibilisation", "médias", "événementiel"] },
    ],
  },
  {
    titre: "Infrastructures, industrie & ressources",
    secteurs: [
      { v: "BTP & infrastructures", motsCles: ["construction", "réhabilitation", "génie civil", "contrôle des travaux"] },
      { v: "Énergie & électricité", motsCles: ["énergie", "électrification", "réseau électrique", "éclairage"] },
      { v: "Eau, hygiène & assainissement", motsCles: ["eau potable", "assainissement", "forage", "WASH"] },
      { v: "Mines & hydrocarbures", motsCles: ["mines", "géologie", "hydrocarbures", "carrières"] },
      { v: "Industrie & transformation", motsCles: ["industrie", "transformation", "usine", "manufacture"] },
      { v: "Télécommunications", motsCles: ["télécommunications", "fibre optique", "réseau mobile"] },
      { v: "Transport & logistique", motsCles: ["transport", "logistique", "véhicules", "entreposage"] },
      { v: "Immobilier & urbanisme", motsCles: ["immobilier", "urbanisme", "aménagement", "cadastre"] },
    ],
  },
  {
    titre: "Social, santé & territoires",
    secteurs: [
      { v: "Santé", motsCles: ["santé", "médicaments", "équipements médicaux", "nutrition"] },
      { v: "Éducation", motsCles: ["éducation", "école", "enseignement", "alphabétisation"] },
      { v: "Agriculture & élevage", motsCles: ["agriculture", "semences", "élevage", "agro-industrie"] },
      { v: "Pêche & sécurité alimentaire", motsCles: ["pêche", "sécurité alimentaire", "aquaculture"] },
      { v: "Environnement & biodiversité", motsCles: ["environnement", "biodiversité", "forêt", "conservation"] },
      { v: "Genre & protection", motsCles: ["genre", "VBG", "protection", "leadership féminin"] },
      { v: "Gouvernance & droits humains", motsCles: ["gouvernance", "droits humains", "justice", "décentralisation"] },
      { v: "Humanitaire & urgence", motsCles: ["humanitaire", "urgence", "abris", "distribution"] },
      { v: "Culture, sport & industries créatives", motsCles: ["culture", "sport", "industries créatives", "patrimoine"] },
      { v: "Tourisme & hôtellerie", motsCles: ["tourisme", "hôtellerie", "restauration"] },
    ],
  },
  {
    titre: "Commerce & finance",
    secteurs: [
      { v: "Commerce & distribution", motsCles: ["commerce", "distribution", "import-export", "grossiste"] },
      { v: "Fournitures & équipements", motsCles: ["fourniture", "équipements", "mobilier", "matériel"] },
      { v: "Banque, microfinance & assurance", motsCles: ["microfinance", "inclusion financière", "assurance", "crédit"] },
      { v: "Sécurité & gardiennage", motsCles: ["sécurité", "gardiennage", "vidéosurveillance"] },
    ],
  },
  {
    titre: "Numérique & métiers du futur",
    secteurs: [
      { v: "Informatique & logiciels", motsCles: ["logiciel", "informatique", "système d'information", "réseaux"] },
      { v: "Intelligence artificielle & data science", motsCles: ["intelligence artificielle", "data science", "apprentissage automatique", "analyse de données"] },
      { v: "Cybersécurité", motsCles: ["cybersécurité", "sécurité informatique", "protection des données"] },
      { v: "Cloud & infrastructures numériques", motsCles: ["cloud", "hébergement", "datacenter", "infrastructure numérique"] },
      { v: "Fintech & paiement mobile", motsCles: ["fintech", "paiement mobile", "mobile money", "transferts monétaires"] },
      { v: "E-commerce & plateformes", motsCles: ["e-commerce", "marketplace", "plateforme numérique"] },
      { v: "Agritech", motsCles: ["agritech", "agriculture intelligente", "traçabilité"] },
      { v: "Healthtech & télémédecine", motsCles: ["e-santé", "télémédecine", "dossier médical"] },
      { v: "Edtech & e-learning", motsCles: ["e-learning", "edtech", "formation en ligne"] },
      { v: "Géomatique, SIG & drones", motsCles: ["SIG", "cartographie", "télédétection", "drones"] },
      { v: "Énergies renouvelables & mobilité électrique", motsCles: ["solaire", "énergies renouvelables", "mini-réseaux", "mobilité électrique"] },
      { v: "Économie verte & crédits carbone", motsCles: ["économie verte", "crédits carbone", "économie circulaire", "recyclage"] },
      { v: "IoT, robotique & villes intelligentes", motsCles: ["IoT", "objets connectés", "robotique", "ville intelligente"] },
      { v: "Blockchain & identité numérique", motsCles: ["blockchain", "identité numérique", "registres numériques"] },
    ],
  },
];
const SECTEURS: Secteur[] = GROUPES_SECTEURS.flatMap((g) => g.secteurs);

const PAYS = [
  { v: "CD", t: "RD Congo" }, { v: "CG", t: "Congo" }, { v: "RW", t: "Rwanda" }, { v: "BI", t: "Burundi" },
  { v: "UG", t: "Ouganda" }, { v: "AO", t: "Angola" }, { v: "ZM", t: "Zambie" }, { v: "CM", t: "Cameroun" },
  { v: "CF", t: "Centrafrique" }, { v: "GA", t: "Gabon" },
];

const STADES = [
  { v: "idee", t: "Idée" }, { v: "prototype", t: "Prototype" },
  { v: "premiers_revenus", t: "Premiers revenus" }, { v: "croissance", t: "Croissance" },
];

// Registre legal : numeros et dates uniquement. Le numero d'impot n'est pas demande.
const PIECES = [
  { type: "rccm", nom: "RCCM", aide: "Registre du commerce et du crédit mobilier", exemple: "CD/KIN/RCCM/23-B-01234", expire: false },
  { type: "id_nat", nom: "Identification nationale", aide: "Numéro d'identification nationale (ID Nat)", exemple: "01-1234-N12345K", expire: false },
  { type: "cnss", nom: "CNSS", aide: "Affiliation à la Caisse nationale de sécurité sociale", exemple: "N° d'affiliation", expire: true },
  { type: "inpp", nom: "INPP", aide: "Institut national de préparation professionnelle", exemple: "N° d'affiliation", expire: true },
  { type: "onem", nom: "ONEM", aide: "Office national de l'emploi", exemple: "N° d'enregistrement", expire: true },
  { type: "arsp", nom: "ARSP", aide: "Autorité de régulation de la sous-traitance (secteur privé)", exemple: "N° d'agrément", expire: true },
  { type: "agrement", nom: "Agrément / licence", aide: "Agrément sectoriel, licence ou certification", exemple: "N° et organisme", expire: true },
];

const ETAPES = [
  { n: "01", t: "Identité", s: "Qui vous êtes" },
  { n: "02", t: "Activité", s: "Ce que vous savez faire" },
  { n: "03", t: "Références", s: "Ce que vous avez réalisé" },
  { n: "04", t: "Conformité", s: "Vos pièces légales" },
  { n: "05", t: "Alertes", s: "Où vous prévenir" },
];
const DERNIERE = ETAPES.length - 1;

type Reference = { titre: string; client: string; bailleur: string; fin: string; montant: string; role: string; description: string };
const REF_VIDE: Reference = { titre: "", client: "", bailleur: "", fin: "", montant: "", role: "titulaire", description: "" };

type Piece = { actif: boolean; numero: string; delivreLe: string; expireLe: string; libelle: string };

/* ------------------------------------------------------------------ */

export function Parcours({ nomInitial, membreInitial, emailInitial, dejaInscrit }: {
  nomInitial: string; membreInitial: string; emailInitial: string; dejaInscrit: number;
}) {
  const router = useRouter();
  const [etape, setEtape] = useState(0);
  const [erreur, setErreur] = useState("");
  const [envoi, demarrer] = useTransition();

  // Identite
  const [nom, setNom] = useState(nomInitial);
  const [nomMembre, setNomMembre] = useState(membreInitial);
  const [type, setType] = useState("");
  const [statut, setStatut] = useState("");
  const [annee, setAnnee] = useState("");
  const [effectif, setEffectif] = useState("");
  const [province, setProvince] = useState("Kinshasa");
  const [ville, setVille] = useState("");
  const [site, setSite] = useState("");
  const [logo, setLogo] = useState<File | null>(null);
  const [logoApercu, setLogoApercu] = useState("");
  // Activite
  const [secteurs, setSecteurs] = useState<string[]>([]);
  const [motsCles, setMotsCles] = useState<string[]>([]);
  const [saisieMot, setSaisieMot] = useState("");
  const [description, setDescription] = useState("");
  const [pays, setPays] = useState<string[]>(["CD"]);
  const [montantMin, setMontantMin] = useState("");
  const [montantMax, setMontantMax] = useState("");
  const [stade, setStade] = useState("");
  const [femmes, setFemmes] = useState(false);
  const [jeunes, setJeunes] = useState(false);
  // References
  const [refs, setRefs] = useState<Reference[]>([]);
  const [brouillon, setBrouillon] = useState<Reference>(REF_VIDE);
  const ajouterRef = () => {
    if (!brouillon.titre.trim()) { setErreur("Indiquez au moins l'intitulé de la référence."); return; }
    setErreur(""); setRefs([...refs, brouillon]); setBrouillon(REF_VIDE);
  };
  // Conformite
  const [pieces, setPieces] = useState<Record<string, Piece>>(
    Object.fromEntries(PIECES.map((p) => [p.type, { actif: p.type === "rccm" || p.type === "id_nat", numero: "", delivreLe: "", expireLe: "", libelle: "" }]))
  );
  // Alertes
  const [email, setEmail] = useState(emailInitial);
  const [whatsapp, setWhatsapp] = useState("");

  const bascule = (liste: string[], v: string) => (liste.includes(v) ? liste.filter((x) => x !== v) : [...liste, v]);

  const suggestions = useMemo(() => {
    const s = SECTEURS.filter((x) => secteurs.includes(x.v)).flatMap((x) => x.motsCles);
    return [...new Set(s)].filter((m) => !motsCles.includes(m)).slice(0, 12);
  }, [secteurs, motsCles]);

  const ajouterMot = (m: string) => {
    const propre = m.trim().replace(/,$/, "");
    if (propre && !motsCles.includes(propre) && motsCles.length < 30) setMotsCles([...motsCles, propre]);
    setSaisieMot("");
  };

  const majPiece = (t: string, champ: keyof Piece, v: string | boolean) =>
    setPieces({ ...pieces, [t]: { ...pieces[t], [champ]: v } });

  const piecesRenseignees = PIECES.filter((p) => pieces[p.type].actif && pieces[p.type].numero.trim());

  // Validation par etape
  const manque = [
    !nom.trim() ? "le nom de l'organisation" : !type ? "le type d'organisation" : "",
    secteurs.length === 0 ? "au moins un secteur" : motsCles.length < 3 ? "au moins 3 mots-clés" : "",
    "",
    "",
    !email.trim() && !whatsapp.trim() ? "un e-mail ou un numéro WhatsApp" : "",
  ][etape];

  const suivant = () => {
    if (manque) { setErreur(`Il manque ${manque}.`); return; }
    setErreur("");
    if (etape < DERNIERE) { setEtape(etape + 1); window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    const profil: ProfilComplet = {
      nom, nomMembre, type, statutJuridique: statut, anneeCreation: annee, effectif, province, ville, siteWeb: site,
      description, secteurs, motsCles, pays, montantMin, montantMax, stade,
      diriges_femmes: femmes, fondateurs_moins_35: jeunes,
      pieces: piecesRenseignees.map((p) => ({
        type: p.type, numero: pieces[p.type].numero, libelle: pieces[p.type].libelle,
        delivreLe: pieces[p.type].delivreLe, expireLe: pieces[p.type].expireLe,
      })),
      emailAlerte: email, whatsapp,
      references: (brouillon.titre.trim() ? [...refs, brouillon] : refs).map((r) => ({ ...r })),
    };
    demarrer(async () => {
      const r = await creerEntrepriseComplete(profil);
      if (r.erreur || !r.orgId) { setErreur(r.erreur ?? "Création impossible."); return; }
      if (logo) {
        // Le logo est envoye apres la creation : il est range sous l'identifiant de l'organisation.
        const supabase = createClient();
        const ext = logo.type === "image/png" ? "png" : logo.type === "image/webp" ? "webp" : "jpg";
        const chemin = `${r.orgId}/logo.${ext}`;
        const { error } = await supabase.storage.from("logos").upload(chemin, logo, { upsert: true, contentType: logo.type });
        if (!error) {
          const url = supabase.storage.from("logos").getPublicUrl(chemin).data.publicUrl;
          await supabase.from("organizations").update({ logo_url: `${url}?v=${Date.now()}` }).eq("id", r.orgId);
        }
      }
      router.push("/tableau-de-bord?bienvenue=1");
    });
  };

  const typeLibelle = TYPES.find((t) => t.v === type)?.t;
  const completude = Math.round(
    ([nom, type, statut, annee, ville].filter(Boolean).length / 5) * 25 +
    Math.min(1, secteurs.length / 2) * 15 + Math.min(1, motsCles.length / 6) * 20 +
    Math.min(1, piecesRenseignees.length / 3) * 25 + (email || whatsapp ? 15 : 0)
  );

  return (
    <div className="pc">
      {/* ---------------- Panneau gauche : progression + fiche vivante ---------------- */}
      <aside className="pc-gauche">
        <SceneAnimee className="scene" intensite={0.6} />
        <div className="pc-gauche-haut">
          <div className="pc-marque"><Marque taille={30} /><span>Libaku<em> AI</em></span></div>
          <p className="pc-sur">{dejaInscrit > 0 ? `Organisation n° ${dejaInscrit + 1} sur 3` : "Profil d'organisation"}</p>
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
          <div className="pc-fiche-tete">
            <span>FICHE ORGANISATION</span>
            <span>{completude}%</span>
          </div>
          <div className="pc-jauge"><i style={{ width: `${completude}%` }} /></div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {logoApercu && <img src={logoApercu} alt="" style={{ width: 56, height: 56, objectFit: "contain", borderRadius: 10, background: "#fff", border: "1px solid #e6eaf2", marginBottom: 12 }} />}
          <h3>{nom.trim() || "Votre organisation"}</h3>
          <p className="pc-fiche-sous">
            {[typeLibelle, statut, annee && `depuis ${annee}`].filter(Boolean).join(" · ") || "Type, statut, année"}
          </p>
          <p className="pc-fiche-lieu">{[ville, province].filter(Boolean).join(", ")}</p>
          {secteurs.length > 0 && (
            <div className="pc-fiche-puces">{secteurs.slice(0, 4).map((s) => <span key={s}>{s}</span>)}{secteurs.length > 4 && <span>+{secteurs.length - 4}</span>}</div>
          )}
          <dl className="pc-fiche-grille">
            <div><dt>Mots-clés</dt><dd>{motsCles.length}</dd></div>
            <div><dt>Références</dt><dd>{refs.length}</dd></div>
            <div><dt>Pièces</dt><dd>{piecesRenseignees.length}</dd></div>
            <div><dt>Pays</dt><dd>{pays.length}</dd></div>
          </dl>
        </div>
      </aside>

      {/* ---------------- Formulaire ---------------- */}
      <main className="pc-droite">
        <div className="pc-mobile-progression" aria-hidden="true">
          {ETAPES.map((e, i) => <i key={e.n} className={i <= etape ? "on" : ""} />)}
        </div>

        <div className="pc-contenu">
          <p className="pc-etape">Étape {etape + 1} sur {ETAPES.length}</p>

          {etape === 0 && (
            <section>
              <h1 className="pc-titre">Commençons par <em>l'essentiel</em>.</h1>
              <p className="pc-intro">Ces informations apparaissent sur votre fiche et servent à vérifier votre éligibilité.</p>

              <div className="pc-bloc">
                <label className="pc-label" htmlFor="nom">Nom de l'organisation</label>
                <input id="nom" className="pc-grand" value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Ex. CO ITECH SOLUTIONS" autoComplete="organization" />
              </div>

              <div className="pc-bloc">
                <span className="pc-label">Logo de l'organisation <span className="pc-option">facultatif · PNG, JPG ou WebP, 1 Mo max.</span></span>
                <div className="logo-org">
                  <div className="logo-org-apercu">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {logoApercu ? <img src={logoApercu} alt="Aperçu du logo" /> : "Aucun logo"}
                  </div>
                  <label className="btn btn-blanc">
                    {logo ? "Changer le logo" : "Choisir un fichier"}
                    <input type="file" accept="image/png,image/jpeg,image/webp" style={{ position: "absolute", width: 1, height: 1, opacity: 0 }}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        if (f.size > 1024 * 1024) { setErreur("Le logo dépasse 1 Mo."); return; }
                        setErreur(""); setLogo(f); setLogoApercu(URL.createObjectURL(f));
                      }} />
                  </label>
                  {logo && <button type="button" className="pc-retour" style={{ minHeight: 44 }} onClick={() => { setLogo(null); setLogoApercu(""); }}>Retirer</button>}
                </div>
              </div>

              <fieldset className="pc-bloc">
                <legend className="pc-label">Type d'organisation</legend>
                <div className="pc-cartes">
                  {TYPES.map((t) => (
                    <button type="button" key={t.v} className={type === t.v ? "pc-carte on" : "pc-carte"} aria-pressed={type === t.v} onClick={() => setType(t.v)}>
                      <b>{t.t}</b><small>{t.d}</small>
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset className="pc-bloc">
                <legend className="pc-label">Forme juridique</legend>
                <div className="pc-puces">
                  {STATUTS.map((s) => (
                    <button type="button" key={s} className={statut === s ? "pc-puce on" : "pc-puce"} aria-pressed={statut === s} onClick={() => setStatut(statut === s ? "" : s)}>{s}</button>
                  ))}
                </div>
              </fieldset>

              <div className="pc-colonnes">
                <div className="pc-bloc">
                  <label className="pc-label" htmlFor="annee">Année de création</label>
                  <input id="annee" inputMode="numeric" maxLength={4} value={annee} onChange={(e) => setAnnee(e.target.value.replace(/\D/g, ""))} placeholder="2021" />
                </div>
                <fieldset className="pc-bloc">
                  <legend className="pc-label">Effectif</legend>
                  <div className="pc-puces">
                    {EFFECTIFS.map((s) => (
                      <button type="button" key={s} className={effectif === s ? "pc-puce on" : "pc-puce"} aria-pressed={effectif === s} onClick={() => setEffectif(effectif === s ? "" : s)}>{s}</button>
                    ))}
                  </div>
                </fieldset>
              </div>

              <div className="pc-colonnes">
                <div className="pc-bloc">
                  <label className="pc-label" htmlFor="province">Province du siège</label>
                  <select id="province" value={province} onChange={(e) => setProvince(e.target.value)}>
                    {PROVINCES.map((p) => <option key={p}>{p}</option>)}
                  </select>
                </div>
                <div className="pc-bloc">
                  <label className="pc-label" htmlFor="ville">Ville</label>
                  <input id="ville" value={ville} onChange={(e) => setVille(e.target.value)} placeholder="Kinshasa, Bukavu, Lubumbashi…" />
                </div>
              </div>

              <div className="pc-colonnes">
                <div className="pc-bloc">
                  <label className="pc-label" htmlFor="site">Site web <span className="pc-option">facultatif</span></label>
                  <input id="site" value={site} onChange={(e) => setSite(e.target.value)} placeholder="www.exemple.cd" inputMode="url" />
                </div>
                <div className="pc-bloc">
                  <label className="pc-label" htmlFor="membre">Votre nom et fonction</label>
                  <input id="membre" value={nomMembre} onChange={(e) => setNomMembre(e.target.value)} placeholder="Ex. Directeur général" autoComplete="name" />
                </div>
              </div>
            </section>
          )}

          {etape === 1 && (
            <section>
              <h1 className="pc-titre">Ce que vous <em>savez faire</em>.</h1>
              <p className="pc-intro">C'est ce qui pilote vos scores : plus vos secteurs et mots-clés sont précis, plus les opportunités proposées sont justes.</p>

              <fieldset className="pc-bloc">
                <legend className="pc-label">Secteurs d'activité <span className="pc-option">{secteurs.length} choisi{secteurs.length > 1 ? "s" : ""}</span></legend>
                {GROUPES_SECTEURS.map((g) => (
                  <div key={g.titre}>
                    <p className="pc-groupe-titre">{g.titre}</p>
                    <div className="pc-puces">
                      {g.secteurs.map((s) => (
                        <button type="button" key={s.v} className={secteurs.includes(s.v) ? "pc-puce on" : "pc-puce"} aria-pressed={secteurs.includes(s.v)} onClick={() => setSecteurs(bascule(secteurs, s.v))}>{s.v}</button>
                      ))}
                    </div>
                  </div>
                ))}
              </fieldset>

              <div className="pc-bloc">
                <label className="pc-label" htmlFor="mot">Mots-clés de vos services <span className="pc-option">{motsCles.length} / 30</span></label>
                <div className="pc-tags" onClick={() => document.getElementById("mot")?.focus()}>
                  {motsCles.map((m) => (
                    <span key={m} className="pc-tag">{m}<button type="button" aria-label={`Retirer ${m}`} onClick={() => setMotsCles(motsCles.filter((x) => x !== m))}>×</button></span>
                  ))}
                  <input id="mot" value={saisieMot} onChange={(e) => setSaisieMot(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === ",") { e.preventDefault(); ajouterMot(saisieMot); }
                      if (e.key === "Backspace" && !saisieMot && motsCles.length) setMotsCles(motsCles.slice(0, -1));
                    }}
                    onBlur={() => saisieMot && ajouterMot(saisieMot)}
                    placeholder={motsCles.length ? "" : "Tapez un mot puis Entrée"} />
                </div>
                {suggestions.length > 0 && (
                  <div className="pc-suggestions">
                    <span>Suggestions :</span>
                    {suggestions.map((m) => <button type="button" key={m} onClick={() => ajouterMot(m)}>+ {m}</button>)}
                  </div>
                )}
              </div>

              <div className="pc-bloc">
                <label className="pc-label" htmlFor="desc">Présentation en quelques lignes <span className="pc-option">facultatif</span></label>
                <textarea id="desc" rows={3} maxLength={600} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Nos références, nos domaines forts, nos zones d'intervention…" />
              </div>

              <fieldset className="pc-bloc">
                <legend className="pc-label">Pays où vous pouvez intervenir</legend>
                <div className="pc-puces">
                  {PAYS.map((p) => (
                    <button type="button" key={p.v} className={pays.includes(p.v) ? "pc-puce on" : "pc-puce"} aria-pressed={pays.includes(p.v)} onClick={() => setPays(bascule(pays, p.v))}>{p.t}</button>
                  ))}
                </div>
              </fieldset>

              <div className="pc-colonnes">
                <div className="pc-bloc">
                  <label className="pc-label" htmlFor="min">Montant minimum visé (USD) <span className="pc-option">facultatif</span></label>
                  <input id="min" inputMode="numeric" value={montantMin} onChange={(e) => setMontantMin(e.target.value.replace(/[^\d]/g, ""))} placeholder="5 000" />
                </div>
                <div className="pc-bloc">
                  <label className="pc-label" htmlFor="max">Montant maximum gérable (USD) <span className="pc-option">facultatif</span></label>
                  <input id="max" inputMode="numeric" value={montantMax} onChange={(e) => setMontantMax(e.target.value.replace(/[^\d]/g, ""))} placeholder="500 000" />
                </div>
              </div>

              {type === "startup" && (
                <fieldset className="pc-bloc">
                  <legend className="pc-label">Stade de la startup</legend>
                  <div className="pc-puces">
                    {STADES.map((s) => (
                      <button type="button" key={s.v} className={stade === s.v ? "pc-puce on" : "pc-puce"} aria-pressed={stade === s.v} onClick={() => setStade(s.v)}>{s.t}</button>
                    ))}
                  </div>
                </fieldset>
              )}

              <fieldset className="pc-bloc">
                <legend className="pc-label">Critères souvent demandés par les bailleurs</legend>
                <label className="pc-interrupteur"><input type="checkbox" checked={femmes} onChange={(e) => setFemmes(e.target.checked)} /><span />Organisation dirigée par une femme</label>
                <label className="pc-interrupteur"><input type="checkbox" checked={jeunes} onChange={(e) => setJeunes(e.target.checked)} /><span />Fondateurs ou dirigeants de moins de 35 ans</label>
              </fieldset>
            </section>
          )}

          {etape === 2 && (
            <section>
              <h1 className="pc-titre">Vos <em>références</em>, votre meilleur argument.</h1>
              <p className="pc-intro">Les bailleurs exigent presque toujours des expériences similaires. Ajoutez vos principales missions : Libaku les compare à chaque annonce pour affiner le score et l'analyse d'éligibilité. Étape facultative, complétable plus tard.</p>

              {refs.length > 0 && (
                <div className="pc-pieces" style={{ marginBottom: 24 }}>
                  {refs.map((r, i) => (
                    <div key={i} className="pc-piece on" style={{ padding: "14px 18px", display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
                      <span><b>{r.titre}</b><small style={{ display: "block", color: "var(--gris)", fontSize: 13 }}>{[r.client, r.bailleur, r.fin, r.montant && `${Number(r.montant).toLocaleString("fr-FR")} USD`].filter(Boolean).join(" · ")}</small></span>
                      <button type="button" className="pc-retour" style={{ minHeight: 40 }} onClick={() => setRefs(refs.filter((_, j) => j !== i))}>Retirer</button>
                    </div>
                  ))}
                </div>
              )}

              <div className="pc-piece on" style={{ padding: "18px 18px 0" }}>
                <div className="pc-bloc">
                  <label className="pc-label" htmlFor="r-titre">Intitulé de la mission ou du marché</label>
                  <input id="r-titre" value={brouillon.titre} onChange={(e) => setBrouillon({ ...brouillon, titre: e.target.value })} placeholder="Ex. Évaluation finale d'un programme de santé maternelle" />
                </div>
                <div className="pc-colonnes">
                  <div className="pc-bloc"><label className="pc-label" htmlFor="r-client">Client</label>
                    <input id="r-client" value={brouillon.client} onChange={(e) => setBrouillon({ ...brouillon, client: e.target.value })} placeholder="Ex. Ministère, ONG, entreprise" /></div>
                  <div className="pc-bloc"><label className="pc-label" htmlFor="r-bailleur">Bailleur <span className="pc-option">facultatif</span></label>
                    <input id="r-bailleur" value={brouillon.bailleur} onChange={(e) => setBrouillon({ ...brouillon, bailleur: e.target.value })} placeholder="Ex. Banque mondiale, USAID, UE" /></div>
                  <div className="pc-bloc"><label className="pc-label" htmlFor="r-fin">Année</label>
                    <input id="r-fin" inputMode="numeric" maxLength={4} value={brouillon.fin} onChange={(e) => setBrouillon({ ...brouillon, fin: e.target.value.replace(/\D/g, "") })} placeholder="2025" /></div>
                  <div className="pc-bloc"><label className="pc-label" htmlFor="r-montant">Montant (USD) <span className="pc-option">facultatif</span></label>
                    <input id="r-montant" inputMode="numeric" value={brouillon.montant} onChange={(e) => setBrouillon({ ...brouillon, montant: e.target.value.replace(/[^\d]/g, "") })} placeholder="45 000" /></div>
                </div>
                <fieldset className="pc-bloc">
                  <legend className="pc-label">Votre rôle</legend>
                  <div className="pc-puces">
                    {[["titulaire", "Titulaire"], ["consortium", "En consortium"], ["sous_traitant", "Sous-traitant"]].map(([v, t]) => (
                      <button type="button" key={v} className={brouillon.role === v ? "pc-puce on" : "pc-puce"} aria-pressed={brouillon.role === v} onClick={() => setBrouillon({ ...brouillon, role: v })}>{t}</button>
                    ))}
                  </div>
                </fieldset>
                <div className="pc-bloc">
                  <label className="pc-label" htmlFor="r-desc">Résultats obtenus <span className="pc-option">facultatif</span></label>
                  <textarea id="r-desc" rows={2} maxLength={800} value={brouillon.description} onChange={(e) => setBrouillon({ ...brouillon, description: e.target.value })} placeholder="Livrables, chiffres clés, zone couverte" />
                </div>
                <div className="pc-bloc"><button type="button" className="pc-suivant" style={{ alignSelf: "flex-start", minHeight: 44 }} onClick={ajouterRef}>+ Ajouter cette référence</button></div>
              </div>
              <p className="pc-note">{refs.length} référence{refs.length > 1 ? "s" : ""} ajoutée{refs.length > 1 ? "s" : ""}. Vous pourrez en ajouter d'autres depuis votre profil.</p>
            </section>
          )}

          {etape === 3 && (
            <section>
              <h1 className="pc-titre">Votre <em>conformité</em>, sans un seul fichier.</h1>
              <p className="pc-intro">Libaku ne stocke aucun document. Indiquez seulement les numéros et les dates : nous vous prévenons quand un dossier exige une pièce manquante ou bientôt expirée.</p>

              <div className="pc-pieces">
                {PIECES.map((p) => {
                  const x = pieces[p.type];
                  return (
                    <div key={p.type} className={x.actif ? "pc-piece on" : "pc-piece"}>
                      <label className="pc-piece-tete">
                        <input type="checkbox" checked={x.actif} onChange={(e) => majPiece(p.type, "actif", e.target.checked)} />
                        <span className="pc-coche" aria-hidden="true" />
                        <span><b>{p.nom}</b><small>{p.aide}</small></span>
                      </label>
                      {x.actif && (
                        <div className="pc-piece-champs">
                          {p.type === "agrement" && (
                            <div className="pc-bloc"><label className="pc-label" htmlFor={`${p.type}-lib`}>Intitulé</label>
                              <input id={`${p.type}-lib`} value={x.libelle} onChange={(e) => majPiece(p.type, "libelle", e.target.value)} placeholder="Ex. Agrément ARPTC, licence d'importation" /></div>
                          )}
                          <div className="pc-bloc"><label className="pc-label" htmlFor={`${p.type}-num`}>Numéro</label>
                            <input id={`${p.type}-num`} className="pc-mono" value={x.numero} onChange={(e) => majPiece(p.type, "numero", e.target.value)} placeholder={p.exemple} /></div>
                          <div className="pc-colonnes">
                            <div className="pc-bloc"><label className="pc-label" htmlFor={`${p.type}-del`}>Délivré le</label>
                              <input id={`${p.type}-del`} type="date" value={x.delivreLe} onChange={(e) => majPiece(p.type, "delivreLe", e.target.value)} /></div>
                            {p.expire && (
                              <div className="pc-bloc"><label className="pc-label" htmlFor={`${p.type}-exp`}>Valable jusqu'au</label>
                                <input id={`${p.type}-exp`} type="date" value={x.expireLe} onChange={(e) => majPiece(p.type, "expireLe", e.target.value)} /></div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              <p className="pc-note">Vous pourrez compléter ou corriger ces informations à tout moment depuis votre profil.</p>
            </section>
          )}

          {etape === 4 && (
            <section>
              <h1 className="pc-titre">Chaque matin, <em>les bonnes</em> opportunités.</h1>
              <p className="pc-intro">Nous vous envoyons uniquement les annonces dont le score est élevé, avant 7 h.</p>

              <div className="pc-colonnes">
                <div className="pc-bloc">
                  <label className="pc-label" htmlFor="email">E-mail de l'alerte</label>
                  <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="direction@entreprise.cd" />
                </div>
                <div className="pc-bloc">
                  <label className="pc-label" htmlFor="wa">WhatsApp <span className="pc-option">facultatif</span></label>
                  <input id="wa" type="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} autoComplete="tel" placeholder="+243 …" />
                </div>
              </div>

              <div className="pc-recap">
                <p className="pc-label">Récapitulatif</p>
                <dl>
                  <div><dt>Organisation</dt><dd>{nom} {typeLibelle && <span>· {typeLibelle}</span>}</dd></div>
                  <div><dt>Siège</dt><dd>{[ville, province].filter(Boolean).join(", ") || "—"}</dd></div>
                  <div><dt>Secteurs</dt><dd>{secteurs.join(", ") || "—"}</dd></div>
                  <div><dt>Mots-clés</dt><dd>{motsCles.join(", ") || "—"}</dd></div>
                  <div><dt>Références</dt><dd>{refs.length || "Aucune pour l'instant"}</dd></div>
                  <div><dt>Pièces légales</dt><dd>{piecesRenseignees.map((p) => p.nom).join(", ") || "Aucune pour l'instant"}</dd></div>
                </dl>
              </div>
            </section>
          )}

          {erreur && <p className="pc-erreur" role="alert">{erreur}</p>}
        </div>

        <div className="pc-barre">
          <button type="button" className="pc-retour" onClick={() => { setErreur(""); setEtape(Math.max(0, etape - 1)); }} disabled={etape === 0 || envoi}>Retour</button>
          <button type="button" className="pc-suivant" onClick={suivant} disabled={envoi}>
            {envoi ? "Création…" : etape < DERNIERE ? "Continuer" : "Créer le profil"}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </button>
        </div>
      </main>
    </div>
  );
}
