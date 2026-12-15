import type { Metadata, Viewport } from "next";
import "./globals.css";

// Toutes les pages sont rendues a la demande : le CDN Hostinger ignore l'en-tete
// "Vary: rsc" et servait la version technique (RSC) des pages mises en cache.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Libaku AI — appels d'offres, subventions et innovation en RDC",
  description:
    "Libaku AI surveille les marchés publics, les subventions et les appels à l'innovation et vous signale chaque matin ceux qui correspondent à votre entreprise.",
  icons: { icon: "/marque/favicon-64.png", apple: "/marque/apple-touch-icon.png" },
  openGraph: { images: ["/marque/libaku-logo.png"] },
};

export const viewport: Viewport = { themeColor: "#071a45", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,800&family=Inter:wght@400;500;600&family=Instrument+Serif:ital@0;1&family=IBM+Plex+Mono:wght@400;500&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
