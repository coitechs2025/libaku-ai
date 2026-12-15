import Link from "next/link";

// Icone seule (globe, anneau orange, loupe) : favicon, petites pastilles.
export function Marque({ taille = 34 }: { taille?: number }) {
  return (
    <span className="marque-tuile" style={{ width: taille, height: taille }} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/marque/libaku-icone.webp" alt="" width={taille} height={taille} />
    </span>
  );
}

// Logo officiel (globe + « Libaku AI » + « Trouvez. Accédez. Réussissez. »).
// Par defaut pour fond sombre (lettres blanches) ; `sombre` = version marine pour fond clair.
// `complet` ajoute la ligne « Veille intelligente • Opportunités mondiales ».
export function LogoImage({ hauteur = 44, sombre = false, complet = false }: { hauteur?: number; sombre?: boolean; complet?: boolean }) {
  const fichier = `/marque/libaku-logo${complet ? "" : "-court"}${sombre ? "" : "-blanc"}.webp`;
  const ratio = complet ? 1200 / 344 : 900 / 216;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={fichier} alt="Libaku AI — Trouvez. Accédez. Réussissez." width={Math.round(hauteur * ratio)} height={hauteur} style={{ display: "block", height: hauteur, width: "auto" }} />
  );
}

export function Logo({ href = "/", sombre = false, hauteur = 40 }: { href?: string; sombre?: boolean; hauteur?: number }) {
  return (
    <Link href={href} className="logo" aria-label="Libaku AI, accueil">
      <LogoImage hauteur={hauteur} sombre={sombre} />
    </Link>
  );
}

// Logo complet pour fond clair (rapports, documents).
export function LogoComplet({ largeur = 220 }: { largeur?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/marque/libaku-logo.webp" alt="Libaku AI — Trouvez. Accédez. Réussissez. Veille intelligente, opportunités mondiales." width={largeur} height={Math.round((largeur * 344) / 1200)} style={{ display: "block", height: "auto" }} />
  );
}
