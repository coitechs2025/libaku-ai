"use client";

import { useMemo, useState } from "react";
import { nomPays, PAYS_AFRIQUE, PAYS_MONDE } from "@/lib/pays";

// Choix des pays : recherche par nom, puces a cocher. Envoie les codes (CD,CG,...) dans le champ `name`.
export function SelecteurPays({ name, initial = [] }: { name: string; initial?: string[] }) {
  const [choisis, setChoisis] = useState<string[]>(initial.map((c) => c.toUpperCase()).filter(Boolean));
  const [q, setQ] = useState("");
  const tous = useMemo(() => [...PAYS_AFRIQUE, ...PAYS_MONDE].map((c) => ({ c, n: nomPays(c) })), []);
  const norm = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const filtres = q ? tous.filter((p) => norm(p.n).includes(norm(q)) || p.c.toLowerCase() === norm(q)) : tous.filter((p) => PAYS_AFRIQUE.slice(0, 16).includes(p.c));
  const basculer = (c: string) => setChoisis((l) => (l.includes(c) ? l.filter((x) => x !== c) : [...l, c]));
  return (
    <div className="pays-sel">
      <input type="hidden" name={name} value={choisis.join(",")} />
      <div className="pays-choisis">
        {choisis.length === 0 && <span className="discret">Aucun pays choisi : vous recevrez les offres de tous les pays.</span>}
        {choisis.map((c) => (
          <button key={c} type="button" className="pays-puce actif" onClick={() => basculer(c)} aria-label={`Retirer ${nomPays(c)}`}>{nomPays(c)} ✕</button>
        ))}
      </div>
      <input type="search" className="pays-recherche" placeholder="Rechercher un pays (ex. Sénégal, Canada)…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="pays-liste">
        {filtres.slice(0, 40).map((p) => (
          <button key={p.c} type="button" className={choisis.includes(p.c) ? "pays-puce actif" : "pays-puce"} onClick={() => basculer(p.c)} aria-pressed={choisis.includes(p.c)}>
            {p.n}
          </button>
        ))}
        {filtres.length === 0 && <span className="discret">Aucun pays trouvé.</span>}
      </div>
    </div>
  );
}
