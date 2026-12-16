// Appel du modele Claude avec sortie structuree garantie : le modele doit « appeler un outil »
// dont le schema JSON est impose (tool_choice). Plus de texte libre a analyser, donc plus de
// reponses « incompletes » dues a un JSON mal forme. Les incidents sont journalises (logs Hostinger).

type Resultat<T> = { donnees: T } | { erreur: string };

export async function appelerOutil<T>(p: {
  usage: "analyse" | "redaction";
  systeme: string;
  message: string;
  outil: string;
  description: string;
  schema: Record<string, unknown>;
  maxTokens: number;
  delaiMs: number;
}): Promise<Resultat<T>> {
  const cle = process.env.ANTHROPIC_API_KEY;
  if (!cle) return { erreur: "Le service d'IA n'est pas configuré." };
  const modele = process.env.LLM_MODEL || "claude-haiku-5-5";

  let reponse: Response;
  try {
    reponse = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": cle, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: modele,
        max_tokens: p.maxTokens,
        system: p.systeme,
        tools: [{ name: p.outil, description: p.description, input_schema: p.schema }],
        tool_choice: { type: "tool", name: p.outil },
        messages: [{ role: "user", content: p.message }],
      }),
      signal: AbortSignal.timeout(p.delaiMs),
    });
  } catch (e) {
    console.error(`[ia] ${p.outil} : pas de reponse (${(e as Error).message})`);
    return { erreur: "Le service d'IA ne répond pas. Réessayez dans un instant." };
  }

  if (!reponse.ok) {
    const detail = await reponse.text().catch(() => "");
    console.error(`[ia] ${p.outil} : HTTP ${reponse.status} ${detail.slice(0, 500)}`);
    if (reponse.status === 401) return { erreur: "Le service d'IA est momentanément indisponible (clé de la plateforme à renouveler). L'équipe Libaku a été alertée." };
    if (reponse.status === 400 && /credit|billing/i.test(detail)) return { erreur: "Crédit IA épuisé : rechargez le compte Anthropic de la plateforme." };
    if (reponse.status === 429 || reponse.status === 529) return { erreur: "Le service d'IA est très sollicité. Réessayez dans une minute." };
    return { erreur: `Le service d'IA a refusé la demande (code ${reponse.status}).` };
  }

  const corps = await reponse.json();
  await journaliserUsage(p.usage, modele, corps.usage);
  const bloc = (corps.content ?? []).find((c: { type: string }) => c.type === "tool_use");
  if (!bloc?.input) {
    console.error(`[ia] ${p.outil} : aucune sortie structuree (stop_reason=${corps.stop_reason})`);
    return { erreur: "Réponse de l'IA inutilisable. Relancez." };
  }
  if (corps.stop_reason === "max_tokens") {
    console.error(`[ia] ${p.outil} : reponse tronquee (max_tokens=${p.maxTokens})`);
    return { erreur: "La réponse de l'IA a été coupée (trop longue). Relancez." };
  }
  return { donnees: bloc.input as T };
}

export const modeleIA = () => process.env.LLM_MODEL || "claude-haiku-5-5";

// Journal des tokens reellement consommes (suivi des credits dans l'administration).
async function journaliserUsage(kind: string, model: string, u: { input_tokens?: number; output_tokens?: number } | undefined) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const cle = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !cle || !u) return;
  try {
    const { createClient } = await import("@supabase/supabase-js");
    await createClient(url, cle, { auth: { persistSession: false } })
      .from("ai_usage").insert({ kind, model, input_tokens: u.input_tokens ?? 0, output_tokens: u.output_tokens ?? 0 });
  } catch { /* le suivi ne doit jamais bloquer l'IA */ }
}

// Tarifs du modele utilise, en dollars par million de tokens (a verifier sur la page Pricing d'Anthropic).
export const TARIF_PAR_MTOK = { entree: 0.10, sortie: 0.50 };
export const coutUsd = (entree: number, sortie: number) => (entree * TARIF_PAR_MTOK.entree + sortie * TARIF_PAR_MTOK.sortie) / 1_000_000;

// Interrupteur general de l'IA (Administration). Par defaut : active.
export const MESSAGE_IA_PAUSE = "Fonction momentanément indisponible : l'analyse et la rédaction par l'IA reviennent très bientôt. Vos quotas ne sont pas consommés.";
export async function iaDisponible(): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const cle = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !cle) return false;
  try {
    const { createClient } = await import("@supabase/supabase-js");
    const { data } = await createClient(url, cle, { auth: { persistSession: false } })
      .from("app_settings").select("value").eq("key", "ia").maybeSingle();
    return (data?.value as { actif?: boolean } | null)?.actif !== false;
  } catch {
    return true;
  }
}
