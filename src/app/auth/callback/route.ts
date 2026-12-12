import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Le lien recu par email arrive ici : on ouvre la session puis on oriente l'utilisateur.
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const { count } = await supabase
        .from("members")
        .select("organization_id", { count: "exact", head: true });
      const destination = count && count > 0 ? "/tableau-de-bord" : "/demarrage";
      return NextResponse.redirect(`${origin}${destination}`);
    }
  }

  return NextResponse.redirect(`${origin}/connexion?erreur=lien`);
}
