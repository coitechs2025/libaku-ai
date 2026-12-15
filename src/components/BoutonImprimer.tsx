"use client";

export function BoutonImprimer() {
  return (
    <button type="button" className="btn btn-ambre" onClick={() => window.print()}>
      Télécharger en PDF
    </button>
  );
}
