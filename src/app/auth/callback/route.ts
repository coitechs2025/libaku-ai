import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Les liens recus par e-mail (confirmation, lien magique, mot de passe oublie) arrivent ici :
// on ouvre la session puis on oriente l'utilisateur.
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  // Derriere Hostinger, request.url pointe vers le serveur interne (0.0.0.0:3000) :
  // on reconstruit l'adresse publique a partir des en-tetes du proxy.
  const h = request.headers;
  const hote = h.get("x-forwarded-host") ?? h.get("host");
  const origin =
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ||
    (hote && !hote.startsWith("0.0.0.0") && !hote.startsWith("localhost") ? `https://${hote}` : new URL(request.url).origin);
  const code = searchParams.get("code");
  const suite = searchParams.get("next");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      if (suite && suite.startsWith("/") && !suite.startsWith("//")) {
        return NextResponse.redirect(`${origin}${suite}`);
      }
      const { count } = await supabase
        .from("members")
        .select("organization_id", { count: "exact", head: true });
      const destination = count && count > 0 ? "/tableau-de-bord" : "/demarrage";
      return NextResponse.redirect(`${origin}${destination}`);
    }
  }

  return NextResponse.redirect(`${origin}/connexion?erreur=lien`);
}
