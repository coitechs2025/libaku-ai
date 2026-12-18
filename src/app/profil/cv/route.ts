import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { clientAdmin } from "@/lib/paiements";

// Lien du CV cree au moment du clic (il expire 2 minutes apres) : plus d'erreur « exp claim »
// quand la page Profil est restee ouverte longtemps.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const orgId = url.searchParams.get("org") ?? "";
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/?connexion=1&suite=/profil", url));
  // Seuls les membres du profil peuvent ouvrir son CV.
  const { data: membre } = await supabase.from("members").select("organization_id").eq("user_id", user.id).eq("organization_id", orgId).maybeSingle();
  if (!membre) return new NextResponse("CV introuvable.", { status: 404 });
  const admin = clientAdmin();
  const { data: org } = await admin.from("organizations").select("cv_path").eq("id", orgId).maybeSingle();
  if (!org?.cv_path) return new NextResponse("Aucun CV enregistré.", { status: 404 });
  const { data: signe } = await admin.storage.from("cv").createSignedUrl(org.cv_path, 120);
  if (!signe?.signedUrl) return new NextResponse("CV momentanément indisponible. Réessayez.", { status: 503 });
  return NextResponse.redirect(signe.signedUrl);
}
