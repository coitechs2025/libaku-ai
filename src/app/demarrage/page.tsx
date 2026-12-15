import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { organisationActive } from "@/lib/organisation";
import { Parcours } from "./Parcours";

export const metadata = { title: "Profil de votre organisation — Libaku AI" };

// Etape 2 apres la creation du compte d'acces : le profil de l'organisation.
export default async function Demarrage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/connexion");

  const { liste } = await organisationActive();
  if (liste.length >= 3) redirect("/tableau-de-bord?limite=1");

  const meta = (user.user_metadata ?? {}) as { org_name?: string; full_name?: string };
  return (
    <Parcours
      nomInitial={liste.length === 0 ? meta.org_name ?? "" : ""}
      membreInitial={meta.full_name ?? ""}
      emailInitial={user.email ?? ""}
      dejaInscrit={liste.length}
    />
  );
}
