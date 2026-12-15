import Link from "next/link";
import { Logo, LogoComplet } from "@/components/Logo";
import { SceneAnimee } from "@/components/SceneAnimee";
import { IcoInnovation, IcoMarche, IcoSubvention } from "@/components/Icones";

export default function Accueil() {
  return (
    <>
      <header className="hero">
        <SceneAnimee className="scene" />
        <div className="contenu">
          <nav aria-label="Navigation">
            <Logo />
            <div className="liens">
              <a href="#familles">Opportunités</a>
              <a href="#fonctionnement">Fonctionnement</a>
              <a href="#pilote">Programme pilote</a>
              <Link href="/connexion" style={{ color: "var(--menthe)", textDecoration: "none" }}>Se connecter</Link>
              <Link href="/inscription" className="btn btn-ambre">Créer un compte</Link>
            </div>
          </nav>
          <div className="hero-grille">
            <div className="hero-texte">
              <p className="surtitre">Trouvez. Accédez. Réussissez.</p>
              <h1>Chaque appel d'offres, chaque subvention, chaque concours. Trouvés pour vous.</h1>
              <p className="chapo">
                Libaku AI surveille 26 sources en RDC et à l'international, lit chaque annonce et
                vous dit chaque matin lesquelles valent votre temps — et pourquoi.
              </p>
              <div className="appels">
                <Link href="/inscription" className="btn btn-ambre">Créer mon compte</Link>
                <a href="#fonctionnement" className="btn btn-contour">Voir comment ça marche</a>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main>
        <section id="familles" className="section">
          <div className="contenu">
            <h2>Trois familles d'opportunités, un seul fil d'actualité.</h2>
            <div className="familles">
              <div className="carte">
                <div className="pastille-icone fam-marche"><IcoMarche /></div>
                <h3>Marchés publics</h3>
                <p>Appels d'offres de l'ARMP, de la DGCMP, de la Banque mondiale, des agences de l'ONU et de la BAD.</p>
              </div>
              <div className="carte">
                <div className="pastille-icone fam-subvention"><IcoSubvention /></div>
                <h3>Subventions</h3>
                <p>Appels à propositions de l'UE, d'Enabel, de la GIZ, de l'AFD, de la Francophonie et des grandes fondations.</p>
              </div>
              <div className="carte">
                <div className="pastille-icone fam-innovation"><IcoInnovation /></div>
                <h3>Innovation &amp; startups</h3>
                <p>Prix, concours et accélérateurs : Tony Elumelu, Orange, Google for Startups, Digital Africa, timbuktoo.</p>
              </div>
            </div>
          </div>
        </section>

        <section style={{ paddingBottom: 112 }}>
          <div className="contenu deux-col">
            <div>
              <p className="surtitre" style={{ color: "var(--ambre-texte)" }}>L'alerte du matin</p>
              <h2 style={{ fontSize: "clamp(32px, 4vw, 44px)" }}>Chaque matin, seulement ce qui vous concerne.</h2>
              <p>Un score sur 100 pour chaque annonce, la raison de ce score, la date limite et les pièces à vérifier. Par e-mail et sur WhatsApp, avant 7 h.</p>
            </div>
            <div style={{ display: "flex", justifyContent: "center" }}>
            <div className="apercu" style={{ maxWidth: 460, width: "100%" }} aria-label="Exemple d'alerte du matin">
              <div className="apercu-tete"><b>Ce matin pour vous</b><span>exemple</span></div>
              <div className="mini">
                <div className="score haut">92</div>
                <div><div className="ligne1" style={{ color: "var(--vert)" }}>Marché · ARMP</div><div className="ligne2">Fourniture d'équipements informatiques</div><div className="ligne3">Clôture dans 12 jours · 2 documents à vérifier</div></div>
              </div>
              <div className="mini">
                <div className="score">78</div>
                <div><div className="ligne1" style={{ color: "var(--ambre-texte)" }}>Subvention · Enabel</div><div className="ligne2">Transformation numérique des PME</div><div className="ligne3">Clôture dans 27 jours · éligible</div></div>
              </div>
              <div className="mini">
                <div className="score">71</div>
                <div><div className="ligne1" style={{ color: "var(--violet)" }}>Innovation · Orange</div><div className="ligne2">Prix pour startups à impact</div><div className="ligne3">Sans prise de participation</div></div>
              </div>
            </div>
            </div>
          </div>
        </section>

        <section id="fonctionnement" style={{ paddingBottom: 112 }}>
          <div className="contenu">
            <div className="panneau">
              <h2 style={{ fontSize: "clamp(32px, 4vw, 44px)" }}>Comment ça marche</h2>
              <div className="etapes">
                <div><div className="num">01</div><h3>Nous collectons</h3><p>26 sources lues automatiquement toutes les deux heures, et vos alertes LinkedIn transférées par e-mail.</p></div>
                <div><div className="num">02</div><h3>L'IA lit pour vous</h3><p>Montant, date limite, éligibilité, documents exigés : une fiche claire en français, sans rien inventer.</p></div>
                <div><div className="num">03</div><h3>Un score expliqué</h3><p>Chaque opportunité est notée sur 100 selon votre secteur, votre pays et votre profil — avec la raison du score.</p></div>
                <div><div className="num">04</div><h3>L'alerte du matin</h3><p>Les meilleures du jour par e-mail et WhatsApp, avant que vos concurrents ne les voient.</p></div>
              </div>
            </div>
          </div>
        </section>

        <section style={{ paddingBottom: 112 }}>
          <div className="contenu deux-col">
            <div>
              <h2 style={{ fontSize: "clamp(32px, 4vw, 44px)" }}>Vos documents restent chez vous.</h2>
              <p>
                Libaku ne stocke aucun fichier. Vous enregistrez seulement les numéros et les dates de
                validité — RCCM, ID Nat, NIF, CNSS — et nous vous prévenons quand un dossier exige une
                pièce manquante ou expirée.
              </p>
            </div>
            <div className="registre" aria-label="Exemple de registre légal">
              <div><b>RCCM</b><span>CD/KIN/RCCM/… · valide</span></div>
              <div><b>ID Nat</b><span>01-… · valide</span></div>
              <div><b>Attestation fiscale</b><span className="alerte">expire dans 9 jours</span></div>
              <div><b>CNSS</b><span>à renseigner</span></div>
            </div>
          </div>
        </section>

        <section id="pilote" style={{ paddingBottom: 112 }}>
          <div className="contenu">
            <div className="bandeau">
              <div>
                <h2 style={{ fontSize: "clamp(32px, 4.5vw, 48px)" }}>Programme pilote : 20 places.</h2>
                <p>Entreprises, ONG et startups de RDC, accompagnées par CO ITECH SOLUTIONS pendant tout le pilote.</p>
              </div>
              <Link href="/inscription" className="btn btn-foret" style={{ minHeight: 56, padding: "0 32px", fontSize: 17 }}>Réserver ma place</Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="pied">
        <div className="contenu">
          <span style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}><LogoComplet largeur={170} /> un produit de CO ITECH SOLUTIONS, Kinshasa</span>
          <span>© {new Date().getFullYear()}</span>
        </div>
      </footer>
    </>
  );
}
