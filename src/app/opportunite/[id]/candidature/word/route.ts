import { createClient } from "@/lib/supabase/server";
import { documentWord, type Candidature } from "@/lib/candidature";

// Telechargement Word (modifiable) du CV adapte ou de la lettre de motivation.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const doc = new URL(req.url).searchParams.get("doc") === "lettre" ? "lettre" : "cv";
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Connexion requise", { status: 401 });
  const { data } = await supabase.from("match_candidatures").select("content").eq("match_id", id).maybeSingle();
  if (!data) return new Response("Dossier introuvable", { status: 404 });
  const c = data.content as Candidature;
  const nom = (c.cv.nom || "Candidat").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9 ._-]+/g, " ").replace(/\s+/g, " ").trim();
  const fichier = `${doc === "cv" ? "CV" : "Lettre de motivation"} - ${nom}.doc`;
  return new Response("\ufeff" + documentWord(c, doc), {
    headers: {
      "content-type": "application/msword; charset=utf-8",
      "content-disposition": `attachment; filename="${fichier}"; filename*=UTF-8''${encodeURIComponent(fichier)}`,
      "cache-control": "private, no-store",
    },
  });
}
