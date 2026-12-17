import type { SupabaseClient } from "@supabase/supabase-js";
import { debutDuMois, formule, LIBELLE_USAGE, type Usage } from "./formules";
import { calculerAcces, ESSAI_CONSULTANT, phasePilote, type OrgFacturation } from "./acces";

// Verifie le quota mensuel de la formule de l'organisation, avant un appel IA payant.
export async function verifierQuota(admin: SupabaseClient, organisationId: string, usage: Usage): Promise<string | null> {
  const { data: org } = await admin.from("organizations").select("plan, billing_exempt, trial_ends_at, paid_until, org_type").eq("id", organisationId).single();
  const acces = calculerAcces(org as OrgFacturation | null, await phasePilote());
  const f = formule(acces.planEffectif);
  if (acces.mode === "essai") {
    // Consultant en essai : une analyse d'eligibilite offerte pour gouter au service.
    if (acces.consultant && usage === "analyse") {
      const { count } = await admin.from("usage_events").select("id", { count: "exact", head: true })
        .eq("organization_id", organisationId).eq("kind", "analyse");
      if ((count ?? 0) < ESSAI_CONSULTANT.analyses) return null;
      return "Votre analyse d'éligibilité offerte a été utilisée. Activez la formule Veille (3 $/mois) pour en obtenir d'autres.";
    }
    return "Cette fonction est réservée aux abonnés. Activez votre abonnement depuis la page Abonnement.";
  }
  const limite = f.quotas[usage];
  if (limite === null) return null;
  if (limite === 0) return `Les ${LIBELLE_USAGE[usage]} ne sont pas incluses dans la formule ${f.nom}. Consultez les tarifs pour passer à une formule supérieure.`;
  const { count } = await admin.from("usage_events").select("id", { count: "exact", head: true })
    .eq("organization_id", organisationId).eq("kind", usage).gte("created_at", debutDuMois());
  if ((count ?? 0) >= limite) return `Vous avez utilisé vos ${limite} ${LIBELLE_USAGE[usage]} du mois (formule ${f.nom}${acces.pilote ? ", phase pilote" : ""}). Le compteur repart le 1er du mois, ou passez à une formule supérieure.`;
  return null;
}

export async function enregistrerUsage(admin: SupabaseClient, organisationId: string, usage: Usage, userId: string) {
  await admin.from("usage_events").insert({ organization_id: organisationId, kind: usage, user_id: userId });
}
