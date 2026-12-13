import Link from "next/link";

// Monogramme Libaku : un « L » sur pastille ambre, avec un point = l'opportunite reperee.
export function Marque({ taille = 34 }: { taille?: number }) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 34 34" aria-hidden="true">
      <rect width="34" height="34" rx="9" fill="#E9A23B" />
      <path d="M11 8v18h13" stroke="#0A3B2C" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="23" cy="11" r="3" fill="#0A3B2C" />
    </svg>
  );
}

export function Logo({ href = "/", sombre = false }: { href?: string; sombre?: boolean }) {
  return (
    <Link href={href} className={sombre ? "logo sombre" : "logo"} aria-label="Libaku AI, accueil">
      <Marque />
      <span>Libaku<em> AI</em></span>
    </Link>
  );
}
