// Alertes groupees : UN seul e-mail par profil et par jour, quel que soit le nombre de nouvelles
// opportunites (10 ou 80), plus un bilan quotidien pour le gestionnaire (CO ITECH).
import { db } from "./lib/db.mjs";
import { envoyerMail, mailDisponible } from "./lib/mail.mjs";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://libakuai.com";
const ADMIN = process.env.ADMIN_ALERT_EMAIL || "c.masimango@libakuai.com";
const SEUIL = 50; // seules les opportunites bien notees declenchent une alerte
const MAX_LIGNES = 10;

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const dateFr = (d) => (d ? new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Kinshasa" }) : "à préciser");
const FAM = { marche: "Marché", subvention: "Subvention", innovation: "Innovation", bourse: "Bourse", recherche: "Recherche" };

function gabarit(titre, corps) {
  return `<!doctype html><html><body style="margin:0;background:#eef2f9;font-family:Arial,Helvetica,sans-serif;color:#0b1f4a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="background:#071a45;padding:22px 28px;color:#fff;font-size:22px;font-weight:bold">Libaku <span style="color:#f7891f">AI</span></td></tr>
<tr><td style="padding:26px 28px"><h1 style="font-size:21px;margin:0 0 14px">${titre}</h1>${corps}</td></tr>
<tr><td style="padding:16px 28px;background:#f6f8fc;font-size:12px;color:#5b6b8c">Vous recevez ce message car vous êtes inscrit sur Libaku AI. Modifiez votre adresse d'alerte dans « Mon profil ».<br>C&amp;O ITECH SOLUTIONS · Kinshasa · contact@libakuai.com</td></tr>
</table></td></tr></table></body></html>`;
}

// Une alerte par profil : toutes les nouvelles correspondances non encore signalees.
export async function envoyerAlertes({ jusqua = Infinity } = {}) {
  if (!mailDisponible()) return { envoyes: 0, raison: "SMTP_PASSWORD absent" };
  const maintenant = new Date().toISOString();
  const { data: orgs } = await db.from("organizations").select("id, name, alert_email, onboarding_completed_at");
  const { data: membres } = await db.from("members").select("organization_id, user_id, role");
  let envoyes = 0, erreurs = 0, signalees = 0;
  for (const org of orgs ?? []) {
    if (Date.now() > jusqua) break;
    if (!org.onboarding_completed_at) continue;
    const { data: matchs } = await db.from("matches")
      .select("id, score, opportunities!inner(title, title_fr, issuer, deadline, family, status)")
      .eq("organization_id", org.id).is("alerted_at", null).gte("score", SEUIL)
      .eq("opportunities.status", "ouvert").order("score", { ascending: false }).limit(500);
    const valides = (matchs ?? []).filter((m) => !m.opportunities.deadline || m.opportunities.deadline > maintenant);
    if (!valides.length) continue;
    let a = org.alert_email;
    if (!a) {
      const m = (membres ?? []).find((x) => x.organization_id === org.id && x.role === "admin") ?? (membres ?? []).find((x) => x.organization_id === org.id);
      if (m) a = (await db.auth.admin.getUserById(m.user_id)).data.user?.email ?? null;
    }
    if (!a) continue;
    const n = valides.length;
    const lignes = valides.slice(0, MAX_LIGNES).map((m) => {
      const o = m.opportunities;
      return `<tr><td style="padding:12px 0;border-bottom:1px solid #e6ebf3">
<span style="display:inline-block;background:#e2ecfc;color:#2a5bc8;font-size:11px;font-weight:bold;padding:3px 8px;border-radius:10px">${FAM[o.family] ?? ""}</span>
<span style="float:right;background:${m.score >= 75 ? "#1f9d6b" : "#f7891f"};color:#fff;font-weight:bold;font-size:14px;padding:4px 10px;border-radius:12px">${m.score}</span>
<div style="font-size:16px;font-weight:bold;margin:6px 0 4px"><a href="${SITE}/opportunite/${m.id}" style="color:#0b1f4a;text-decoration:none">${esc(o.title_fr || o.title)}</a></div>
<div style="font-size:13px;color:#5b6b8c">${esc(o.issuer || "")}${o.issuer ? " · " : ""}Date limite : ${dateFr(o.deadline)}</div></td></tr>`;
    }).join("");
    const reste = n > MAX_LIGNES ? `<p style="font-size:14px;margin:16px 0 0">… et <b>${n - MAX_LIGNES} autre${n - MAX_LIGNES > 1 ? "s" : ""}</b> dans votre tableau de bord.</p>` : "";
    const corps = `<p style="font-size:15px;line-height:1.5;margin:0 0 8px">Bonjour ${esc(org.name)},<br>Libaku a trouvé <b>${n} nouvelle${n > 1 ? "s" : ""} opportunité${n > 1 ? "s" : ""}</b> qui correspond${n > 1 ? "ent" : ""} à votre profil :</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${lignes}</table>${reste}
<p style="margin:24px 0 0"><a href="${SITE}/tableau-de-bord" style="background:#f7891f;color:#fff;text-decoration:none;font-weight:bold;padding:13px 22px;border-radius:24px;display:inline-block">Voir toutes mes opportunités</a></p>`;
    try {
      await envoyerMail({
        a, sujet: `${n} nouvelle${n > 1 ? "s" : ""} opportunité${n > 1 ? "s" : ""} pour vous sur Libaku AI`,
        html: gabarit(`${n} nouvelle${n > 1 ? "s" : ""} opportunité${n > 1 ? "s" : ""} pour vous`, corps),
        texte: `Libaku a trouvé ${n} nouvelle(s) opportunité(s) pour vous : ${SITE}/tableau-de-bord`,
      });
      await db.from("matches").update({ alerted_at: maintenant }).in("id", valides.map((m) => m.id));
      envoyes++; signalees += n;
    } catch (e) {
      erreurs++;
      console.error(`Alerte non envoyee a ${org.name} :`, e.message);
    }
  }
  return { envoyes, signalees, erreurs };
}

// Bilan quotidien pour le gestionnaire de la plateforme.
export async function envoyerBilanAdmin(bilanAlertes) {
  if (!mailDisponible()) return false;
  const depuis = new Date(Date.now() - 24 * 3_600_000).toISOString();
  const [{ data: users }, { data: membres }, { count: opps24 }, { count: ouvertes }, { data: pannes }, { data: orgs24 }] = await Promise.all([
    db.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    db.from("members").select("user_id"),
    db.from("opportunities").select("id", { count: "exact", head: true }).gte("created_at", depuis),
    db.from("opportunities").select("id", { count: "exact", head: true }).eq("status", "ouvert"),
    db.from("sources").select("name").eq("is_active", true).eq("health", "en_panne"),
    db.from("organizations").select("name, org_type, profil_individuel, created_at").gte("created_at", depuis),
  ]);
  const tous = users?.users ?? [];
  const avec = new Set((membres ?? []).map((m) => m.user_id));
  const nouveaux = tous.filter((u) => u.created_at >= depuis);
  const inacheves = tous.filter((u) => !avec.has(u.id));
  const typeDe = (p) => (p === "consultant" ? "Consultant" : p === "academique" ? "Enseignant / chercheur / étudiant" : p === "organisation" ? "Organisation" : "?");
  const li = (x) => `<li style="margin:4px 0">${x}</li>`;
  const corps = `
<p style="font-size:15px;margin:0 0 6px"><b>${nouveaux.length}</b> nouveau${nouveaux.length > 1 ? "x" : ""} compte${nouveaux.length > 1 ? "s" : ""} en 24 h · <b>${tous.length}</b> au total</p>
<ul style="padding-left:18px;font-size:14px;margin:0 0 14px">${nouveaux.map((u) => li(`${esc(u.user_metadata?.full_name || "—")} · ${typeDe(u.user_metadata?.profil_type)} · ${esc(u.email)}${avec.has(u.id) ? " ✅ profil terminé" : " ⏳ profil inachevé"}`)).join("") || li("Aucun")}</ul>
<p style="font-size:15px;margin:0 0 6px"><b>${(orgs24 ?? []).length}</b> profil${(orgs24 ?? []).length > 1 ? "s" : ""} créé${(orgs24 ?? []).length > 1 ? "s" : ""} en 24 h</p>
<p style="font-size:15px;margin:14px 0 6px">⏳ <b>${inacheves.length}</b> inscription${inacheves.length > 1 ? "s" : ""} inachevée${inacheves.length > 1 ? "s" : ""} à relancer</p>
<ul style="padding-left:18px;font-size:14px;margin:0 0 14px">${inacheves.slice(0, 20).map((u) => li(`${esc(u.user_metadata?.full_name || "—")} · ${typeDe(u.user_metadata?.profil_type)} · ${esc(u.email)}`)).join("") || li("Aucune")}</ul>
<p style="font-size:15px;margin:14px 0 6px">📰 <b>${opps24 ?? 0}</b> nouvelle${(opps24 ?? 0) > 1 ? "s" : ""} opportunité${(opps24 ?? 0) > 1 ? "s" : ""} en 24 h · <b>${ouvertes ?? 0}</b> ouvertes</p>
<p style="font-size:15px;margin:6px 0">✉️ <b>${bilanAlertes?.envoyes ?? 0}</b> alerte${(bilanAlertes?.envoyes ?? 0) > 1 ? "s" : ""} envoyée${(bilanAlertes?.envoyes ?? 0) > 1 ? "s" : ""} aux inscrits (${bilanAlertes?.signalees ?? 0} opportunités signalées${bilanAlertes?.erreurs ? `, ${bilanAlertes.erreurs} échec(s)` : ""})</p>
<p style="font-size:15px;margin:6px 0">🔌 Sources en panne : ${(pannes ?? []).map((s) => esc(s.name)).join(", ") || "aucune"}</p>
<p style="margin:22px 0 0"><a href="${SITE}/admin" style="background:#071a45;color:#fff;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:24px;display:inline-block">Ouvrir le Pilotage</a></p>`;
  await envoyerMail({ a: ADMIN, sujet: `Bilan Libaku AI : ${nouveaux.length} nouveau(x) compte(s), ${opps24 ?? 0} opportunité(s)`, html: gabarit("Bilan quotidien de la plateforme", corps), texte: `Bilan : ${SITE}/admin` });
  return true;
}

// Une fois par jour : au premier passage apres 7 h (heure de Kinshasa = 6 h UTC), ou sur demande.
export async function tourneeQuotidienne({ forcer = false, jusqua = Infinity } = {}) {
  if (!mailDisponible()) return "e-mails non configures (SMTP_PASSWORD)";
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const { data: reglage } = await db.from("app_settings").select("value").eq("key", "alertes").maybeSingle();
  const dejaFait = reglage?.value?.date === aujourdhui;
  if (!forcer && (dejaFait || new Date().getUTCHours() < 6)) return "pas encore l'heure";
  const bilan = await envoyerAlertes({ jusqua });
  let admin = false;
  try { admin = await envoyerBilanAdmin(bilan); } catch (e) { console.error("Bilan admin non envoye :", e.message); }
  await db.from("app_settings").upsert({ key: "alertes", value: { date: aujourdhui, ...bilan, bilan_admin: admin }, updated_at: new Date().toISOString() });
  return { ...bilan, bilan_admin: admin };
}
