import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Libaku AI - Appels d'offres, subventions et innovation en RDC",
  description:
    "Libaku AI detecte chaque jour les appels d'offres, subventions et appels a l'innovation qui correspondent a votre entreprise.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <header className="entete">
          <Link href="/" className="logo">Libaku AI</Link>
          <nav className="discret">
            <Link href="/tableau-de-bord">Tableau de bord</Link>
          </nav>
        </header>
        {children}
        <footer className="conteneur discret">
          Libaku AI - un produit de CO ITECH SOLUTIONS
        </footer>
      </body>
    </html>
  );
}
