"use client";

import { useState } from "react";

// Copie un texte dans le presse-papiers (pour le coller dans Word ou Google Docs).
export function BoutonCopier({ texte }: { texte: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      className="btn-copier"
      onClick={async () => {
        try { await navigator.clipboard.writeText(texte); setOk(true); setTimeout(() => setOk(false), 2000); } catch { /* presse-papiers refuse */ }
      }}
    >
      {ok ? "Copié ✓" : "Copier"}
    </button>
  );
}
