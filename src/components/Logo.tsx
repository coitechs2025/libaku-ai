import Link from "next/link";

// Icône de la marque (globe, anneau orange, loupe) sur pastille blanche,
// lisible sur les fonds sombres comme clairs.
export function Marque({ taille = 34 }: { taille?: number }) {
  return (
    <span className="marque-tuile" style={{ width: taille, height: taille }} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/marque/libaku-icone.webp" alt="" width={taille} height={taille} />
    </span>
  );
}

// Logo compact : icône + nom. `sombre` pour un fond clair.
export function Logo({ href = "/", sombre = false }: { href?: string; sombre?: boolean }) {
  return (
    <Link href={href} className={sombre ? "logo sombre" : "logo"} aria-label="Libaku AI, accueil">
      <Marque />
      <span>Libaku<em> AI</em></span>
    </Link>
  );
}

// Logo officiel complet (avec signature), pour les fonds clairs.
export function LogoComplet({ largeur = 220 }: { largeur?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/marque/libaku-logo.webp" alt="Libaku AI — Trouvez. Accédez. Réussissez." width={largeur} height={Math.round(largeur * 0.294)} style={{ display: "block", height: "auto" }} />
  );
}
