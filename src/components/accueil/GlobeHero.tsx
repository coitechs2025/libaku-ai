"use client";

import dynamic from "next/dynamic";

// Le globe (Three.js) est charge cote navigateur uniquement, apres le texte de la page.
const Globe3D = dynamic(() => import("./Globe3D"), { ssr: false, loading: () => null });

// Colonne droite du hero : globe anime en fond, contenu (connexion) au premier plan.
export function GlobeHero({ children }: { children?: React.ReactNode }) {
  return (
    <div className="lk-hero-droite">
      <div className="lk-globe-zone" aria-hidden="true">
        <div className="lk-globe-lueur" />
        <div className="lk-globe-orbite" />
        <Globe3D />
      </div>
      {children}
    </div>
  );
}
