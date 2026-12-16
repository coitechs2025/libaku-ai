// Paiements Mobile Money : numeros marchands, rapprochement automatique avec les SMS de
// confirmation transferes depuis le telephone du beneficiaire, activation de l'abonnement.
import { createHash } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { formule } from "./formules";

export const BENEFICIAIRE = "MASIMANGO KYANGA CYRILLE";
export const OPERATEURS = {
  mpesa: { nom: "M-Pesa (Vodacom)", numero: "0810174897" },
  airtel_money: { nom: "Airtel Money", numero: "0990095123" },
  orange_money: { nom: "Orange Money", numero: "0855575818" },
} as const;
export type Operateur = keyof typeof OPERATEURS;
export const DUREES = [1, 3, 6, 12] as const;
export const WHATSAPP_ADMIN = "243990095123";

export const montantDu = (plan: string, mois: number) => (formule(plan).prixMensuelUsd ?? 0) * mois;

// Reference de transaction normalisee : lettres et chiffres en majuscules, sans espaces ni ponctuation.
export const normaliserReference = (r: string) => r.toUpperCase().replace(/[^A-Z0-9]/g, "");
export const referenceValide = (r: string) => /^(?=.*\d)(?=.*[A-Z])[A-Z0-9]{8,30}$/.test(r);

export const empreinte = (t: string) => createHash("sha256").update(t).digest("hex");

export function clientAdmin(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const cle = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !cle) throw new Error("Configuration Supabase manquante");
  return createClient(url, cle, { auth: { persistSession: false } });
}

// Montant recu lu dans un SMS : le premier montant en USD (ou en CDF/FC converti au taux configure),
// en ignorant ceux precedes de « solde », « balance », « frais » ou « fee ». Null si aucun montant fiable.
export function montantRecuDuSms(texte: string, tauxCdf: number | null): number | null {
  const t = texte.replace(/\u00a0/g, " ");
  const nombre = (x: string) => {
    let n = x.trim().replace(/\s/g, "");
    if (/^\d{1,3}([.,]\d{3})+([.,]\d{1,2})?$/.test(n)) n = n.replace(/[.,](?=\d{3}(\D|$))/g, "");
    return Number(n.replace(",", "."));
  };
  const trouves: { pos: number; usd: number }[] = [];
  const ajouter = (re: RegExp, conv: (n: number) => number) => {
    for (const m of t.matchAll(re)) {
      const avant = t.slice(Math.max(0, (m.index ?? 0) - 25), m.index ?? 0).toLowerCase();
      if (/(solde|balance|frais|fee|commission)/.test(avant)) continue;
      const v = conv(nombre(m[1]));
      if (Number.isFinite(v) && v > 0) trouves.push({ pos: m.index ?? 0, usd: v });
    }
  };
  ajouter(/(?:USD|US\$|\$)\s?(\d[\d\s.,]*)/gi, (n) => n);
  ajouter(/(\d[\d\s.,]*)\s?(?:USD|US\$|\$)/gi, (n) => n);
  if (tauxCdf && tauxCdf > 0) {
    ajouter(/(?:CDF|FC)\s?(\d[\d\s.,]*)/gi, (n) => n / tauxCdf);
    ajouter(/(\d[\d\s.,]*)\s?(?:CDF|FC)\b/gi, (n) => n / tauxCdf);
  }
  trouves.sort((x, y) => x.pos - y.pos);
  return trouves[0]?.usd ?? null;
}

export async function tauxCdf(admin: SupabaseClient): Promise<number | null> {
  const { data } = await admin.from("app_settings").select("value").eq("key", "taux_cdf").maybeSingle();
  const v = Number((data?.value as { taux?: number } | null)?.taux);
  return Number.isFinite(v) && v > 0 ? v : null;
}

// Active (ou prolonge) l'abonnement d'une demande validee.
export async function activerDemande(admin: SupabaseClient, demandeId: string, par: "sms" | "admin", note?: string) {
  const { data: d } = await admin.from("payment_requests").select("*").eq("id", demandeId).single();
  if (!d || d.status === "valide") return false;
  const { data: org } = await admin.from("organizations").select("paid_until").eq("id", d.organization_id).single();
  const base = org?.paid_until && new Date(org.paid_until) > new Date() ? new Date(org.paid_until) : new Date();
  base.setUTCDate(base.getUTCDate() + 30 * d.months);
  await admin.from("payment_requests").update({ status: "valide", validated_by: par, validated_at: new Date().toISOString(), admin_note: note ?? null }).eq("id", d.id).eq("status", "en_attente");
  await admin.from("organizations").update({ plan: d.plan, paid_until: base.toISOString() }).eq("id", d.organization_id);
  await admin.from("payments").insert({
    organization_id: d.organization_id, amount: d.amount_usd, currency: "USD", method: d.operator, reference: d.reference,
    period_start: new Date().toISOString().slice(0, 10), period_end: base.toISOString().slice(0, 10),
  });
  return true;
}

// Cherche un SMS recu (non encore utilise) qui confirme cette demande : la reference doit y figurer
// et le montant lu doit couvrir le montant du. Renvoie true si la demande a ete validee.
export async function rapprocherDemande(admin: SupabaseClient, demandeId: string) {
  const { data: d } = await admin.from("payment_requests").select("id, reference, amount_usd, status").eq("id", demandeId).single();
  if (!d || d.status !== "en_attente") return false;
  const depuis = new Date(Date.now() - 10 * 86_400_000).toISOString();
  const { data: sms } = await admin.from("payment_sms").select("id, body").is("matched_request", null).gte("received_at", depuis).limit(500);
  const taux = await tauxCdf(admin);
  for (const s of sms ?? []) {
    if (!normaliserReference(s.body).includes(d.reference)) continue;
    const recu = montantRecuDuSms(s.body, taux);
    if (recu === null || recu + 0.01 < Number(d.amount_usd)) continue;
    const { data: pris } = await admin.from("payment_sms").update({ matched_request: d.id }).eq("id", s.id).is("matched_request", null).select("id");
    if (!pris?.length) continue; // deja utilise entre-temps
    return activerDemande(admin, d.id, "sms");
  }
  return false;
}

// A la reception d'un SMS : on essaie toutes les demandes en attente.
export async function rapprocherSms(admin: SupabaseClient) {
  const { data: demandes } = await admin.from("payment_requests").select("id").eq("status", "en_attente").limit(200);
  let n = 0;
  for (const d of demandes ?? []) if (await rapprocherDemande(admin, d.id)) n++;
  return n;
}
