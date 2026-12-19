import { createClient } from "@/lib/supabase/server";
import { documentWord, type Candidature } from "@/lib/candidature";

const NOMS = { cv: "CV", lettre: "Lettre de motivation", technique: "Offre technique", financiere: "Offre financiere" } as const;

// Telechargement Word (modifiable) d'une piece du dossier de candidature.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const q = new URL(req.url).searchParams;
  const d = q.get("doc");
  const doc: keyof typeof NOMS = d === "lettre" || d === "technique" || d === "financiere" ? d : "cv";
  const prix = (q.get("prix") ?? "").split(",").map((x) => (x.trim() === "" || isNaN(Number(x)) ? null : Number(x)));
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Connexion requise", { status: 401 });
  const { data } = await supabase.from("match_candidatures").select("content").eq("match_id", id).maybeSingle();
  if (!data) return new Response("Dossier introuvable", { status: 404 });
  const c = data.content as Candidature;
  const nom = (c.cv.nom || "Candidat").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9 ._-]+/g, " ").replace(/\s+/g, " ").trim();
  const fichier = `${NOMS[doc]} - ${nom}.doc`;
  return new Response("\ufeff" + documentWord(c, doc, prix), {
    headers: {
      "content-type": "application/msword; charset=utf-8",
      "content-disposition": `attachment; filename="${fichier}"; filename*=UTF-8''${encodeURIComponent(fichier)}`,
      "cache-control": "private, no-store",
    },
  });
}
