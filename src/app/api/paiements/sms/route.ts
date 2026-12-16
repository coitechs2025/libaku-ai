import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { clientAdmin, empreinte, rapprocherSms } from "@/lib/paiements";

// Reception des SMS de confirmation Mobile Money, transferes par une application Android
// installee sur le telephone du beneficiaire. Le SMS est enregistre, puis rapproche des
// demandes d'activation en attente (reference + montant) : l'abonnement s'active seul.
export const dynamic = "force-dynamic";

async function jetonValide(jeton: string | null) {
  if (!jeton || jeton.length < 20) return false;
  const admin = clientAdmin();
  const { data } = await admin.from("app_settings").select("value").eq("key", "sms_jeton").maybeSingle();
  const attendu = (data?.value as { empreinte?: string } | null)?.empreinte;
  if (!attendu) return false;
  const a = Buffer.from(empreinte(jeton)), b = Buffer.from(attendu);
  return a.length === b.length && timingSafeEqual(a, b);
}

function champ(o: Record<string, unknown>, noms: string[]) {
  for (const n of noms) {
    const v = o[n];
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  return "";
}

export async function POST(req: Request) {
  const url = new URL(req.url);
  if (!(await jetonValide(url.searchParams.get("jeton")))) return NextResponse.json({ ok: false }, { status: 401 });

  let donnees: Record<string, unknown> = {};
  const type = req.headers.get("content-type") ?? "";
  try {
    if (type.includes("application/json")) donnees = await req.json();
    else if (type.includes("form")) donnees = Object.fromEntries((await req.formData()).entries());
    else donnees = { text: await req.text() };
  } catch {
    return NextResponse.json({ ok: false, erreur: "corps illisible" }, { status: 400 });
  }
  const texte = champ(donnees, ["text", "body", "message", "msg", "sms", "content"]).slice(0, 2000);
  const expediteur = champ(donnees, ["from", "sender", "phone", "number", "address"]).slice(0, 60);
  if (!texte) return NextResponse.json({ ok: false, erreur: "texte absent" }, { status: 400 });

  const admin = clientAdmin();
  await admin.from("payment_sms").insert({ sender: expediteur || null, body: texte });
  const valides = await rapprocherSms(admin);
  return NextResponse.json({ ok: true, valides });
}
