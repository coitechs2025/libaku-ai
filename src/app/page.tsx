import type { Metadata } from "next";
import Link from "next/link";
import { createClient as clientAdmin } from "@supabase/supabase-js";
import { Logo } from "@/components/Logo";
import { GlobeHero } from "@/components/accueil/GlobeHero";
import { Compteur } from "@/components/accueil/Compteur";
import { ConnexionRapide } from "@/components/accueil/ConnexionRapide";
import { createClient } from "@/lib/supabase/server";
import { SECTEURS } from "@/lib/secteurs";
import { ETAPES_PLATEFORME, FAMILLES_OPPORTUNITES, FONCTIONNALITES, SECTEURS_VITRINE, SOURCES_VITRINE } from "@/lib/vitrine";
import "./accueil.css";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://libakuai.com";
const EDITEUR = "C&O ITECH SOLUTIONS";
const DESCRIPTION =
  "LIBAKU AI détecte, analyse et centralise les appels d'offres, financements, subventions et partenariats stratégiques du monde entier pour vous permettre de ne manquer aucune opportunité.";

export const metadata: Metadata = {
  title: "LIBAKU AI — Veille intelligente des opportunités internationales",
  description: DESCRIPTION,
  alternates: { canonical: SITE },
  openGraph: {
    title: "LIBAKU AI — Les opportunités mondiales, désormais à votre portée",
    description: DESCRIPTION,
    url: SITE,
    siteName: "LIBAKU AI",
    locale: "fr_FR",
    type: "website",
    images: ["/marque/libaku-logo.png"],
  },
};

type Chiffres = { opportunites: number; catalogue: number; collecte: string[]; pays: number; noms: string[] };

// Chiffres reels de la plateforme (aucune valeur inventee). En cas d'indisponibilite, on affiche « — ».
async function chiffres(): Promise<Chiffres | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const cle = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !cle) return null;
  try {
    const sb = clientAdmin(url, cle, { auth: { persistSession: false } });
    const [o, s, p] = await Promise.all([
      sb.from("opportunities").select("id", { count: "exact", head: true }),
      sb.from("sources").select("name, health").eq("is_active", true),
      sb.from("opportunities").select("countries").limit(5000),
    ]);
    const lignes = (s.data ?? []).filter((x) => x.name !== "Ajout manuel");
    const noms = lignes.map((x) => x.name as string);
    const collecte = lignes.filter((x) => x.health === "ok").map((x) => x.name as string);
    const pays = new Set((p.data ?? []).flatMap((r) => (r.countries as string[] | null) ?? []));
    return { opportunites: o.count ?? 0, catalogue: noms.length, collecte, pays: pays.size, noms };
  } catch {
    return null;
  }
}

function Icone({ d, taille = 22 }: { d: string; taille?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={taille} height={taille} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

const NAV = [
  { href: "#accueil", t: "Accueil" },
  { href: "#opportunites", t: "Opportunités" },
  { href: "#sources", t: "Sources" },
  { href: "#fonctionnalites", t: "Fonctionnalités" },
  { href: "#a-propos", t: "À propos" },
  { href: "/tarifs", t: "Tarifs" },
];

export default async function Accueil({ searchParams }: { searchParams: Promise<{ connexion?: string; suite?: string }> }) {
  const { connexion, suite } = await searchParams;
  const supabase = await createClient();
  const [c, { data: { user } }] = await Promise.all([chiffres(), supabase.auth.getUser()]);
  const prenom = (user?.user_metadata?.full_name as string | undefined)?.split(" ")[0] ?? null;
  const stats = [
    { v: c?.opportunites, l: "Opportunités détectées", d: "Annonces collectées et analysées" },
    { v: c?.catalogue, l: "Sources au catalogue", d: c ? `dont ${c.collecte.length} en collecte automatique` : "Sources institutionnelles" },
    { v: c?.pays, l: "Pays couverts", d: "Pays cités dans les annonces" },
    { v: SECTEURS.length, l: "Secteurs analysés", d: "Secteurs de la grille Libaku" },
  ];
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "LIBAKU AI",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    description: DESCRIPTION,
    url: SITE,
    inLanguage: "fr",
    publisher: { "@type": "Organization", name: EDITEUR },
  };

  return (
    <div className="lk" id="accueil">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <a className="lk-evitement" href="#contenu">Aller au contenu</a>

      {/* ---------------- Navigation ---------------- */}
      <header className="lk-nav">
        <div className="lk-nav-interieur">
          <Logo />
          <nav aria-label="Navigation principale" className="lk-nav-liens">
            {NAV.map((n) => <a key={n.href} href={n.href}>{n.t}</a>)}
          </nav>
          <div className="lk-nav-actions">
            <a href="#connexion" className="lk-lien-connexion">Connexion</a>
            <Link href="/inscription" className="lk-btn lk-btn-primaire lk-btn-petit">Commencer</Link>
            <details className="lk-menu">
              <summary aria-label="Ouvrir le menu"><span /><span /><span /></summary>
              <div className="lk-menu-panneau">
                {NAV.map((n) => <a key={n.href} href={n.href}>{n.t}</a>)}
                <a href="#connexion">Connexion</a>
                <Link href="/inscription" className="lk-btn lk-btn-primaire">Commencer</Link>
              </div>
            </details>
          </div>
        </div>
      </header>

      <main id="contenu">
        {/* ---------------- Hero ---------------- */}
        <section className="lk-hero">
          <div className="lk-grille-fond" aria-hidden="true" />
          <div className="lk-hero-interieur">
            <div className="lk-hero-texte">
              <p className="lk-badge"><span className="lk-badge-point" />Veille mondiale des opportunités, propulsée par l'IA</p>
              <h1>Les opportunités mondiales, <span className="lk-degrade">désormais à votre portée.</span></h1>
              <p className="lk-chapo">
                LIBAKU AI détecte, analyse et centralise les appels d'offres, financements, subventions et partenariats
                stratégiques pour vous permettre de ne manquer aucune opportunité.
              </p>
              <div className="lk-appels">
                <Link href="/tableau-de-bord" className="lk-btn lk-btn-primaire">
                  Explorer les opportunités
                  <Icone d="M5 12h14m-5-5 5 5-5 5" taille={18} />
                </Link>
                <a href="#fonctionnalites" className="lk-btn lk-btn-verre">Découvrir LIBAKU AI</a>
              </div>
              <p className="lk-signature">Un produit de <b>{EDITEUR}</b></p>
            </div>
            <GlobeHero>
              <ConnexionRapide connecte={!!user} nom={prenom} suite={suite} focus={connexion === "1"} />
            </GlobeHero>
          </div>
        </section>

        {/* ---------------- Statistiques ---------------- */}
        <section className="lk-stats" aria-labelledby="titre-stats">
          <h2 id="titre-stats" className="lk-visuellement-cache">LIBAKU AI en chiffres</h2>
          <div className="lk-stats-grille">
            {stats.map((s) => (
              <div key={s.l} className="lk-stat">
                <strong>{typeof s.v === "number" ? <Compteur valeur={s.v} /> : "—"}</strong>
                <span className="lk-stat-libelle">{s.l}</span>
                <span className="lk-stat-detail">{s.d}</span>
              </div>
            ))}
          </div>
          <p className="lk-stats-note"><span className="lk-badge-point" />Chiffres réels de la plateforme, mis à jour à chaque collecte.</p>
        </section>

        {/* ---------------- Familles d'opportunites ---------------- */}
        <section id="opportunites" className="lk-section">
          <div className="lk-entete">
            <p className="lk-surtitre">Opportunités</p>
            <h2>Toutes les familles d'opportunités, au même endroit.</h2>
            <p>Des marchés publics aux bourses de doctorat, LIBAKU AI suit les formats qui comptent pour les organisations comme pour les personnes.</p>
          </div>
          <div className="lk-familles">
            {FAMILLES_OPPORTUNITES.map((f, i) => (
              <article key={f.titre} className="lk-famille">
                <span className="lk-famille-num">{String(i + 1).padStart(2, "0")}</span>
                <h3>{f.titre}</h3>
                <p>{f.texte}</p>
                <div className="lk-codes">{f.codes.map((code) => <span key={code}>{code}</span>)}</div>
              </article>
            ))}
          </div>
        </section>

        {/* ---------------- Fonctionnalites ---------------- */}
        <section id="fonctionnalites" className="lk-section">
          <div className="lk-entete">
            <p className="lk-surtitre">Fonctionnalités</p>
            <h2>Une veille qui lit, trie et explique à votre place.</h2>
          </div>
          <div className="lk-cartes">
            {FONCTIONNALITES.map((f) => (
              <article key={f.titre} className="lk-carte">
                <span className="lk-carte-icone"><Icone d={f.icone} /></span>
                <h3>{f.titre}</h3>
                <p>{f.texte}</p>
              </article>
            ))}
          </div>

          <ol className="lk-parcours" aria-label="Du signal à la décision">
            {ETAPES_PLATEFORME.map((e, i) => (
              <li key={e.titre}>
                <span className="lk-parcours-num">{i + 1}</span>
                <h3>{e.titre}</h3>
                <p>{e.texte}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* ---------------- Sources ---------------- */}
        <section id="sources" className="lk-section lk-section-sources">
          <div className="lk-entete">
            <p className="lk-surtitre">Sources internationales</p>
            <h2>Des sources institutionnelles, humanitaires et financières.</h2>
            <p>Exemples de sources du catalogue LIBAKU AI, avec leur état réel de branchement. La liste s'enrichit en continu.</p>
          </div>
          <ul className="lk-sources">
            {SOURCES_VITRINE.map((s) => {
              const auto = !!s.cle && !!c?.collecte.includes(s.cle);
              const catalogue = !!s.cle && !!c?.noms.includes(s.cle);
              const etat = auto ? "Collecte automatique" : catalogue ? (s.note ?? "Au catalogue") : "Prévue";
              return (
                <li key={s.nom} className={auto ? "lk-source active" : catalogue ? "lk-source catalogue" : "lk-source"}>
                  <span className="lk-source-nom">{s.nom}</span>
                  <span className="lk-source-etat">{etat}</span>
                </li>
              );
            })}
          </ul>
          <p className="lk-legende">
            <span><i className="lk-pastille active" />Collecte automatique : relevée plusieurs fois par jour</span>
            <span><i className="lk-pastille catalogue" />Au catalogue : branchement en cours</span>
            <span><i className="lk-pastille" />Prévue : intégration à venir</span>
          </p>
        </section>

        {/* ---------------- Secteurs ---------------- */}
        <section className="lk-section">
          <div className="lk-entete">
            <p className="lk-surtitre">Secteurs d'intervention</p>
            <h2>Pensée pour tous les métiers de l'impact et de l'économie.</h2>
            <p>{SECTEURS.length} secteurs dans la grille d'analyse, y compris les métiers du futur — et de nouveaux secteurs s'ajoutent sans refonte.</p>
          </div>
          <ul className="lk-secteurs">
            {SECTEURS_VITRINE.map((s) => (
              <li key={s.nom}><Icone d={s.icone} taille={20} /><span>{s.nom}</span></li>
            ))}
            {SECTEURS.length > SECTEURS_VITRINE.length && (
              <li><span>et {SECTEURS.length - SECTEURS_VITRINE.length} autres secteurs</span></li>
            )}
          </ul>
        </section>

        {/* ---------------- A propos ---------------- */}
        <section id="a-propos" className="lk-section">
          <div className="lk-apropos">
            <div>
              <p className="lk-surtitre">À propos</p>
              <h2>Une identité, une mission : <span className="lk-degrade">trouver, accéder, réussir.</span></h2>
            </div>
            <div className="lk-apropos-texte">
              <p>
                LIBAKU AI est une plateforme de veille stratégique conçue pour les entreprises, ONG, institutions,
                consultants, enseignants, chercheurs et étudiants qui répondent à des opportunités internationales.
              </p>
              <p>
                Elle réunit en un seul endroit la détection des annonces, leur lecture par l'intelligence artificielle,
                l'évaluation de votre éligibilité et la préparation de la décision.
              </p>
              <p className="lk-signature">LIBAKU AI — Un produit de <b>{EDITEUR}</b></p>
            </div>
          </div>
        </section>

        {/* ---------------- Appel final ---------------- */}
        <section className="lk-final">
          <h2>Ne laissez plus passer une opportunité.</h2>
          <p>Créez votre compte, décrivez votre organisation, et laissez LIBAKU AI faire la veille.</p>
          <div className="lk-appels">
            <Link href="/inscription" className="lk-btn lk-btn-primaire">Commencer</Link>
            <a href="#connexion" className="lk-btn lk-btn-verre">Connexion</a>
          </div>
        </section>
      </main>

      {/* ---------------- Pied de page ---------------- */}
      <footer className="lk-pied">
        <div className="lk-pied-grille">
          <div>
            <Logo hauteur={54} />
            <p>Veille intelligente des appels d'offres, financements, subventions et partenariats stratégiques à travers le monde.</p>
          </div>
          <nav aria-label="Plan du site">
            <h3>Navigation</h3>
            {NAV.map((n) => <a key={n.href} href={n.href}>{n.t}</a>)}
          </nav>
          <div>
            <h3>Plateforme</h3>
            <Link href="/connexion">Connexion</Link>
            <Link href="/inscription">Créer un compte</Link>
            <Link href="/confidentialite">Confidentialité</Link>
            <Link href="/conditions">Conditions d'utilisation</Link>
          </div>
          <div>
            <h3>Contact</h3>
            <a href="mailto:direction@coitechs.com">direction@coitechs.com</a>
          </div>
        </div>
        <div className="lk-pied-bas">
          <p><b>LIBAKU AI — Un produit de {EDITEUR}</b></p>
          <p>© {new Date().getFullYear()} {EDITEUR}. Tous droits réservés.</p>
        </div>
      </footer>
    </div>
  );
}
