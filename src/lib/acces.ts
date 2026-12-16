// Regles d'acces d'une organisation.
// - exemptee (organisations de CO ITECH SOLUTIONS) : acces complet, sans paiement
// - abonnement paye en cours (paid_until dans le futur) : acces complet selon la formule
// - sinon : essai = la premiere collecte reste visible ; les opportunites trouvees ensuite sont
//   verrouillees jusqu'au paiement, et la formule effective est « Decouverte » (pas d'analyse IA).
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CodeFormule } from "./formules";

export type OrgFacturation = { plan: string | null; billing_exempt: boolean | null; trial_ends_at: string | null; paid_until: string | null };

export type Acces = {
  mode: "complet" | "essai";
  planEffectif: CodeFormule;
  exemptee: boolean;
  essaiFin: string | null;
  payeJusqua: string | null;
};

export function calculerAcces(o: OrgFacturation | null): Acces {
  const plan = (o?.plan ?? "decouverte") as CodeFormule;
  if (o?.billing_exempt) return { mode: "complet", planEffectif: plan === "decouverte" ? "pilote" : plan, exemptee: true, essaiFin: null, payeJusqua: null };
  if (o?.paid_until && new Date(o.paid_until) > new Date()) {
    return { mode: "complet", planEffectif: plan, exemptee: false, essaiFin: o.trial_ends_at, payeJusqua: o.paid_until };
  }
  return { mode: "essai", planEffectif: "decouverte", exemptee: false, essaiFin: o?.trial_ends_at ?? null, payeJusqua: o?.paid_until ?? null };
}

// Une correspondance est verrouillee si elle a ete trouvee apres la premiere collecte gratuite.
export function estVerrouillee(a: Acces, creeLe: string | null | undefined) {
  if (a.mode === "complet" || !a.essaiFin || !creeLe) return false;
  return new Date(creeLe).getTime() > new Date(a.essaiFin).getTime() + 60_000;
}

export async function accesOrganisation(supabase: SupabaseClient, orgId: string): Promise<Acces> {
  const { data } = await supabase.from("organizations").select("plan, billing_exempt, trial_ends_at, paid_until").eq("id", orgId).maybeSingle();
  return calculerAcces(data as OrgFacturation | null);
}

export async function estAdminPlateforme(supabase: SupabaseClient, userId: string) {
  const { data } = await supabase.from("platform_admins").select("user_id").eq("user_id", userId).maybeSingle();
  return !!data;
}

// Vrai si la correspondance appartient a une organisation en fin d'essai et a ete trouvee apres l'essai.
export async function matchVerrouille(supabase: SupabaseClient, matchId: string) {
  const { data: m } = await supabase.from("matches").select("created_at, organization_id").eq("id", matchId).maybeSingle();
  if (!m) return false;
  return estVerrouillee(await accesOrganisation(supabase, m.organization_id), m.created_at);
}
