import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

// Point d'entree de la collecte automatique, appele par la tache planifiee Hostinger :
//   curl "https://<site>/api/cron?jeton=<jeton secret>"
// Le serveur web dispose deja des variables d'environnement du site.
// Hostinger coupe une requete apres 120 s : chaque etape a donc un budget de temps,
// et ce qui reste est traite au passage suivant.
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export async function GET(request: Request) {
  const debut = Date.now();
  const jeton = new URL(request.url).searchParams.get("jeton") ?? "";
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const cle = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !cle) return NextResponse.json({ ok: false, erreur: "configuration" }, { status: 500 });

  const admin = createClient(url, cle, { auth: { persistSession: false } });
  const { data: jetons } = await admin.from("cron_tokens").select("token_hash");
  const empreinte = Buffer.from(sha256(jeton));
  const autorise = jeton.length >= 32 && (jetons ?? []).some((j) => {
    const b = Buffer.from(j.token_hash as string);
    return b.length === empreinte.length && timingSafeEqual(b, empreinte);
  });
  if (!autorise) return NextResponse.json({ ok: false }, { status: 401 });

  const { data: run } = await admin
    .from("cron_runs")
    .insert({ trigger: "web" })
    .select("id")
    .single();

  const bilan: Record<string, unknown> = {};
  let erreur: string | null = null;
  try {
    const { collecterTout } = await import("../../../../worker/collect.mjs");
    const { extraireLot } = await import("../../../../worker/extract.mjs");
    const { scorerTout } = await import("../../../../worker/score.mjs");
    const { tourneeQuotidienne } = await import("../../../../worker/alertes.mjs");

    // Alertes groupees du matin (un e-mail par inscrit) + bilan du gestionnaire.
    try {
      const forcer = new URL(request.url).searchParams.get("alertes") === "1";
      bilan.alertes = await tourneeQuotidienne({ forcer, jusqua: debut + 30_000 });
    } catch (e) {
      bilan.alertes = `erreur : ${e instanceof Error ? e.message : String(e)}`;
    }

    bilan.pages = await collecterTout({ jusqua: debut + 50_000 });
    bilan.opportunites = process.env.ANTHROPIC_API_KEY
      ? await extraireLot({ jusqua: debut + 82_000 })
      : "extraction en attente de la cle IA";
    bilan.correspondances = await scorerTout({ jusqua: debut + 116_000, maxAppels: 6 });
  } catch (e) {
    erreur = e instanceof Error ? e.message : String(e);
  }

  if (run) {
    await admin
      .from("cron_runs")
      .update({ finished_at: new Date().toISOString(), summary: bilan, error: erreur })
      .eq("id", run.id);
  }
  return NextResponse.json(
    { ok: !erreur, duree_s: Math.round((Date.now() - debut) / 1000), ...bilan, erreur },
    { headers: { "Cache-Control": "no-store" } }
  );
}
