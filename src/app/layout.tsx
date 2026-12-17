import type { Metadata, Viewport } from "next";
import "./globals.css";
import { GardeVersion } from "@/components/GardeVersion";

// Toutes les pages sont rendues a la demande : le CDN Hostinger ignore l'en-tete
// "Vary: rsc" et servait la version technique (RSC) des pages mises en cache.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://libakuai.com"),
  title: "LIBAKU AI — Veille intelligente des opportunités internationales",
  description:
    "LIBAKU AI détecte, analyse et centralise les appels d'offres, financements, subventions et partenariats stratégiques du monde entier.",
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
      <body>{children}<GardeVersion /></body>
    </html>
  );
}
