"use client";

import dynamic from "next/dynamic";

// Le globe (Three.js) est charge cote navigateur uniquement, apres le texte de la page.
const Globe3D = dynamic(() => import("./Globe3D"), { ssr: false, loading: () => null });

const CARTES = [
  { titre: "Global tender detected", classe: "c1", icone: "M4 7h16M4 12h16M4 17h10" },
  { titre: "New funding opportunity", classe: "c2", icone: "M12 3v18M7 8h7.5a3 3 0 0 1 0 6H8" },
  { titre: "International grant", classe: "c3", icone: "M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z" },
  { titre: "Strategic partnership", classe: "c4", icone: "M8 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c.6-3 2.6-5 5-5s4.4 2 5 5m-1-4.4c.9-.4 2-.6 3-.6 2.4 0 4.4 2 5 5" },
];

export function GlobeHero() {
  return (
    <div className="lk-globe-zone" aria-hidden="true">
      <div className="lk-globe-lueur" />
      <div className="lk-globe-orbite" />
      <Globe3D />
      {CARTES.map((c) => (
        <div key={c.classe} className={`lk-flottante ${c.classe}`}>
          <span className="lk-flottante-icone">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={c.icone} /></svg>
          </span>
          <span className="lk-flottante-corps">
            <span className="lk-flottante-titre">{c.titre}</span>
            <span className="lk-squelette" style={{ width: "86%" }} />
            <span className="lk-squelette" style={{ width: "58%" }} />
          </span>
          <span className="lk-flottante-demo">démo</span>
        </div>
      ))}
    </div>
  );
}
