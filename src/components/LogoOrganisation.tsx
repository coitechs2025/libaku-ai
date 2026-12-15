"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// Envoi ou remplacement du logo de l'organisation (image publique, 1 Mo max).
export function LogoOrganisation({ orgId, url, modifiable }: { orgId: string; url: string | null; modifiable: boolean }) {
  const router = useRouter();
  const [apercu, setApercu] = useState(url ?? "");
  const [etat, setEtat] = useState<"" | "envoi" | "ok" | "erreur">("");
  const [message, setMessage] = useState("");

  async function envoyer(f: File) {
    if (f.size > 1024 * 1024) { setEtat("erreur"); setMessage("Le fichier dépasse 1 Mo."); return; }
    if (!["image/png", "image/jpeg", "image/webp"].includes(f.type)) { setEtat("erreur"); setMessage("Formats acceptés : PNG, JPG ou WebP."); return; }
    setEtat("envoi");
    const supabase = createClient();
    const ext = f.type === "image/png" ? "png" : f.type === "image/webp" ? "webp" : "jpg";
    const chemin = `${orgId}/logo.${ext}`;
    const { error } = await supabase.storage.from("logos").upload(chemin, f, { upsert: true, contentType: f.type });
    if (error) { setEtat("erreur"); setMessage(error.message); return; }
    const publique = `${supabase.storage.from("logos").getPublicUrl(chemin).data.publicUrl}?v=${Date.now()}`;
    const { error: e2 } = await supabase.from("organizations").update({ logo_url: publique }).eq("id", orgId);
    if (e2) { setEtat("erreur"); setMessage(e2.message); return; }
    setApercu(publique); setEtat("ok"); router.refresh();
  }

  return (
    <div className="logo-org">
      <div className="logo-org-apercu">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {apercu ? <img src={apercu} alt="Logo de l'organisation" /> : "Aucun logo"}
      </div>
      {modifiable && (
        <label className="btn btn-blanc">
          {etat === "envoi" ? "Envoi…" : apercu ? "Remplacer le logo" : "Ajouter le logo"}
          <input type="file" accept="image/png,image/jpeg,image/webp" disabled={etat === "envoi"}
            style={{ position: "absolute", width: 1, height: 1, opacity: 0 }}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) envoyer(f); }} />
        </label>
      )}
      {etat === "ok" && <span className="puce">Logo enregistré</span>}
      {etat === "erreur" && <span className="erreur" style={{ fontSize: 14 }}>{message}</span>}
    </div>
  );
}
