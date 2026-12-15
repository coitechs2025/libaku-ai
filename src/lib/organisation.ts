import { cache } from "react";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";

// Un compte peut gerer jusqu'a 3 organisations. L'organisation "active"
// est memorisee dans un cookie et toujours reverifiee contre les adhesions.
export const COOKIE_ORG = "libaku_org";

export type Adhesion = { organization_id: string; role: "admin" | "membre"; nom: string; complet: boolean; logo: string | null };

export const organisationActive = cache(async () => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { active: null, liste: [] as Adhesion[] };
  const { data } = await supabase
    .from("members")
    .select("organization_id, role, organizations(name, onboarding_completed_at, logo_url)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true });

  const liste: Adhesion[] = (data ?? []).map((m) => {
    const o = m.organizations as unknown as { name: string; onboarding_completed_at: string | null; logo_url: string | null } | null;
    return {
      organization_id: m.organization_id as string,
      role: m.role as "admin" | "membre",
      nom: o?.name ?? "Organisation",
      complet: !!o?.onboarding_completed_at,
      logo: o?.logo_url ?? null,
    };
  });

  const choix = (await cookies()).get(COOKIE_ORG)?.value;
  const active = liste.find((a) => a.organization_id === choix) ?? liste[0] ?? null;
  return { active, liste };
});
