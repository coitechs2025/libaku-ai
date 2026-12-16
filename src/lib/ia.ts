// Appel du modele Claude avec sortie structuree garantie : le modele doit « appeler un outil »
// dont le schema JSON est impose (tool_choice). Plus de texte libre a analyser, donc plus de
// reponses « incompletes » dues a un JSON mal forme. Les incidents sont journalises (logs Hostinger).

type Resultat<T> = { donnees: T } | { erreur: string };

export async function appelerOutil<T>(p: {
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
    if (reponse.status === 400 && /credit|billing/i.test(detail)) return { erreur: "Crédit IA épuisé : rechargez le compte Anthropic de la plateforme." };
    if (reponse.status === 429 || reponse.status === 529) return { erreur: "Le service d'IA est très sollicité. Réessayez dans une minute." };
    return { erreur: `Le service d'IA a refusé la demande (code ${reponse.status}).` };
  }

  const corps = await reponse.json();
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
