// Regles d'acces d'une organisation.
// - exemptee (organisations de CO ITECH SOLUTIONS) : acces complet, sans paiement
// - abonnement paye en cours (paid_until dans le futur) : acces complet selon la formule
// - sinon : essai = la premiere collecte reste visible ; les opportunites trouvees ensuite sont
//   verrouillees jusqu'au paiement, et la formule effective est « Decouverte » (pas d'analyse IA).
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CodeFormule } from "./formules";

export type OrgFacturation = { plan: string | null; billing_exempt: boolean | null; trial_ends_at: string | null; paid_until: string | null; org_type?: string | null };

// Essai gratuit des consultants independants : un avant-gout, pas tout le service.
export const ESSAI_CONSULTANT = { opportunites: 5, analyses: 1 };

export type Acces = {
  mode: "complet" | "essai";
  planEffectif: CodeFormule;
  exemptee: boolean;
  essaiFin: string | null;
  payeJusqua: string | null;
  consultant: boolean;
  pilote: boolean;
};

// Phase pilote : tout le service est offert a tous (formule « Pilote »), sans verrou ni paiement.
// Interrupteur dans Pilotage > Paiements & IA (app_settings « pilote »). Actif par defaut.
export async function phasePilote(): Promise<boolean> {
  try {
    const { clientAdmin } = await import("./paiements");
    const { data } = await clientAdmin().from("app_settings").select("value").eq("key", "pilote").maybeSingle();
    return (data?.value as { actif?: boolean } | null)?.actif !== false;
  } catch { return true; }
}

export function calculerAcces(o: OrgFacturation | null, pilote = false): Acces {
  const plan = (o?.plan ?? "decouverte") as CodeFormule;
  const consultant = o?.org_type === "consultant";
  if (pilote) return { mode: "complet", planEffectif: "pilote", exemptee: !!o?.billing_exempt, essaiFin: null, payeJusqua: o?.paid_until ?? null, consultant, pilote: true };
  if (o?.billing_exempt) return { mode: "complet", planEffectif: plan === "decouverte" ? "pilote" : plan, exemptee: true, essaiFin: null, payeJusqua: null, consultant, pilote: false };
  if (o?.paid_until && new Date(o.paid_until) > new Date()) {
    return { mode: "complet", planEffectif: plan, exemptee: false, essaiFin: o.trial_ends_at, payeJusqua: o.paid_until, consultant, pilote: false };
  }
  return { mode: "essai", planEffectif: "decouverte", exemptee: false, essaiFin: o?.trial_ends_at ?? null, payeJusqua: o?.paid_until ?? null, consultant, pilote: false };
}

// Une correspondance est verrouillee si elle a ete trouvee apres la premiere collecte gratuite.
export function estVerrouillee(a: Acces, creeLe: string | null | undefined) {
  if (a.mode === "complet" || !a.essaiFin || !creeLe) return false;
  return new Date(creeLe).getTime() > new Date(a.essaiFin).getTime() + 60_000;
}

// Correspondances verrouillees d'une liste. Pour un consultant en essai, seules les
// ESSAI_CONSULTANT.opportunites meilleures de la premiere collecte restent ouvertes.
export function verrouillees(a: Acces, matchs: { id: string; created_at: string; score: number }[]): Set<string> {
  const fermees = new Set<string>();
  if (a.mode === "complet") return fermees;
  const offertes = matchs.filter((m) => !estVerrouillee(a, m.created_at));
  for (const m of matchs) if (estVerrouillee(a, m.created_at)) fermees.add(m.id);
  if (a.consultant) {
    [...offertes].sort((x, y) => y.score - x.score).slice(ESSAI_CONSULTANT.opportunites).forEach((m) => fermees.add(m.id));
  }
  return fermees;
}

export async function accesOrganisation(supabase: SupabaseClient, orgId: string): Promise<Acces> {
  const { data } = await supabase.from("organizations").select("plan, billing_exempt, trial_ends_at, paid_until, org_type").eq("id", orgId).maybeSingle();
  return calculerAcces(data as OrgFacturation | null, await phasePilote());
}

export async function estAdminPlateforme(supabase: SupabaseClient, userId: string) {
  const { data } = await supabase.from("platform_admins").select("user_id").eq("user_id", userId).maybeSingle();
  return !!data;
}

// Vrai si la correspondance appartient a une organisation en fin d'essai et a ete trouvee apres l'essai.
export async function matchVerrouille(supabase: SupabaseClient, matchId: string) {
  const { data: m } = await supabase.from("matches").select("created_at, organization_id").eq("id", matchId).maybeSingle();
  if (!m) return false;
  const a = await accesOrganisation(supabase, m.organization_id);
  if (estVerrouillee(a, m.created_at)) return true;
  if (a.mode === "essai" && a.consultant) {
    const { data: tous } = await supabase.from("matches").select("id, created_at, score").eq("organization_id", m.organization_id).neq("status", "ignore").order("score", { ascending: false }).limit(300);
    return verrouillees(a, (tous ?? []) as { id: string; created_at: string; score: number }[]).has(matchId);
  }
  return false;
}
