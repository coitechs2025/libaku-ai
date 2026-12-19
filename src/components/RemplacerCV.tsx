"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { mettreAJourCV } from "@/app/consultant";

// Remplacement du CV depuis le profil : le texte est relu et les opportunites recalculees.
export function RemplacerCV({ orgId, present = true }: { orgId: string; present?: boolean }) {
  const router = useRouter();
  const [etat, setEtat] = useState("");
  return (
    <label className="btn btn-blanc" style={{ cursor: "pointer" }}>
      <input type="file" accept="application/pdf,.pdf" style={{ display: "none" }} onChange={async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        if (f.size > 5 * 1024 * 1024) { setEtat("Le CV dépasse 5 Mo."); return; }
        setEtat("Envoi…");
        const chemin = `${orgId}/cv.pdf`;
        const { error } = await createClient().storage.from("cv").upload(chemin, f, { upsert: true, contentType: "application/pdf" });
        if (error) { setEtat("Envoi impossible."); return; }
        const r = await mettreAJourCV(orgId, chemin);
        setEtat(r.erreur ?? "CV mis à jour.");
        router.refresh();
      }} />
      {etat || (present ? "Remplacer mon CV (PDF)" : "Ajouter mon CV (PDF)")}
    </label>
  );
}
