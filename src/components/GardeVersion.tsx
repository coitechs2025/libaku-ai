"use client";

import { useEffect } from "react";

/*
 * Apres une mise en ligne, une page restee ouverte appelle des actions serveur qui n'existent plus
 * (« Failed to find Server Action »). On recharge alors la page une fois, proprement, au lieu
 * d'afficher une erreur incomprehensible.
 */
export function GardeVersion() {
  useEffect(() => {
    const perimee = (m: string) => /Server Action|unexpected response was received from the server|Failed to fetch dynamically imported module|ChunkLoadError/i.test(m);
    const recharger = () => {
      try {
        const deja = Number(sessionStorage.getItem("libaku-recharge") ?? 0);
        if (Date.now() - deja < 30_000) return; // pas de boucle
        sessionStorage.setItem("libaku-recharge", String(Date.now()));
      } catch { /* stockage indisponible : on recharge quand meme */ }
      const bandeau = document.createElement("div");
      bandeau.textContent = "Libaku vient d'être mis à jour, la page se recharge…";
      bandeau.setAttribute("role", "status");
      bandeau.style.cssText = "position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:9999;background:#071a45;color:#fff;padding:12px 20px;border-radius:999px;font:600 14px Inter,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.3)";
      document.body.appendChild(bandeau);
      setTimeout(() => window.location.reload(), 900);
    };
    const surRejet = (e: PromiseRejectionEvent) => { const m = String((e.reason as Error)?.message ?? e.reason ?? ""); if (perimee(m)) recharger(); };
    const surErreur = (e: ErrorEvent) => { if (perimee(String(e.message ?? ""))) recharger(); };
    window.addEventListener("unhandledrejection", surRejet);
    window.addEventListener("error", surErreur);
    return () => { window.removeEventListener("unhandledrejection", surRejet); window.removeEventListener("error", surErreur); };
  }, []);
  return null;
}
