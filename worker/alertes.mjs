// Alertes groupees : UN seul e-mail par profil et par jour, quel que soit le nombre de nouvelles
// opportunites (10 ou 80), plus un bilan quotidien pour le gestionnaire (CO ITECH).
import { db } from "./lib/db.mjs";
import { envoyerMail, mailDisponible } from "./lib/mail.mjs";
import { RAISONS, lienBlocage } from "./lib/blocages.mjs";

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
  const { data: orgs } = await db.from("organizations").select("id, name, org_type, alert_email, onboarding_completed_at");
  const { data: membres } = await db.from("members").select("organization_id, user_id, role");
  let envoyes = 0, erreurs = 0, signalees = 0;
  for (const org of orgs ?? []) {
    if (Date.now() > jusqua) break;
    if (!org.onboarding_completed_at) continue;
    const { data: matchs } = await db.from("matches")
      .select("id, score, score_details, opportunities!inner(title, title_fr, issuer, deadline, family, status)")
      .eq("organization_id", org.id).is("alerted_at", null).gte("score", SEUIL)
      .eq("opportunities.status", "ouvert").order("score", { ascending: false }).limit(500);
    const valides = (matchs ?? []).filter((m) => (!m.opportunities.deadline || m.opportunities.deadline > maintenant)
      // Profil individuel : seulement les offres dont le metier a ete verifie par le recruteur IA.
      && (org.org_type !== "consultant" || (m.score_details?.metier && m.score_details.metier.cle === m.score_details.empreinte && m.score_details.metier.retenu)));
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
<div style="font-size:13px;color:#5b6b8c">${esc(o.issuer || "")}${o.issuer ? " · " : ""}Date limite : ${dateFr(o.deadline)}</div>${org.org_type === "consultant" ? `<div style="margin-top:6px"><a href="${SITE}/opportunite/${m.id}/candidature" style="font-size:13px;font-weight:bold;color:#c2620a;text-decoration:none">✍️ Préparer mon dossier de candidature →</a></div>` : ""}</td></tr>`;
    }).join("");
    const reste = n > MAX_LIGNES ? `<p style="font-size:14px;margin:16px 0 0">… et <b>${n - MAX_LIGNES} autre${n - MAX_LIGNES > 1 ? "s" : ""}</b> dans votre tableau de bord.</p>` : "";
    const corps = `<p style="font-size:15px;line-height:1.5;margin:0 0 8px">Bonjour ${esc(org.name)},<br>Libaku a trouvé <b>${n} nouvelle${n > 1 ? "s" : ""} opportunité${n > 1 ? "s" : ""}</b> qui correspond${n > 1 ? "ent" : ""} à votre profil :</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${lignes}</table>${reste}${org.org_type === "consultant" ? `<p style="font-size:14px;line-height:1.5;margin:16px 0 0;padding:12px 14px;background:#fff6ec;border-left:3px solid #f7891f;border-radius:6px"><b>Nouveau :</b> pour chacune de ces offres, Libaku repère les pièces exigées par l'annonce (CV, lettre de motivation, offre technique et financière) et les prépare à partir de votre vrai parcours. Téléchargeables en Word ou en PDF.</p>` : ""}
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

// Relance du matin pour les inscriptions inachevees : un rappel par jour, 5 au maximum
// (au-dela, les messages finiraient en courrier indesirable et nuiraient a l'adresse libakuai.com).
const MAX_RELANCES = 5;
export async function relancerInacheves({ jusqua = Infinity } = {}) {
  if (!mailDisponible()) return { relances: 0 };
  const [{ data: users }, { data: membres }] = await Promise.all([
    db.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    db.from("members").select("user_id"),
  ]);
  const avec = new Set((membres ?? []).map((m) => m.user_id));
  const aujourdhui = new Date().toISOString().slice(0, 10);
  let relances = 0, terminees = 0;
  for (const u of users?.users ?? []) {
    if (Date.now() > jusqua) break;
    if (avec.has(u.id) || !u.email) continue;
    const suivi = u.app_metadata?.relances ?? { n: 0, date: null };
    if (suivi.n >= MAX_RELANCES) { terminees++; continue; }
    if (suivi.date === aujourdhui) continue;
    if (Date.now() - new Date(u.created_at).getTime() < 4 * 3_600_000) continue; // laisser le temps de finir seul (4 h)
    const nom = u.user_metadata?.full_name ? `Bonjour ${esc(String(u.user_metadata.full_name).split(" ")[0])},` : "Bonjour,";
    const p = u.user_metadata?.profil_type;
    const etape = p === "organisation"
      ? "présentez votre organisation (secteurs, pays, références) : cela prend environ 5 minutes."
      : "déposez votre CV, ou remplissez votre profil à la main si vous n'avez pas de PDF sous la main : cela prend 2 minutes.";
    const pour = p === "organisation" ? "les appels d'offres, subventions et appels à projets" : p === "academique" ? "les bourses, appels de recherche et fellowships" : "les missions de consultance";
    const lien = `${SITE}/demarrage${p ? `?profil=${p}` : ""}`;
    const corps = `<p style="font-size:15px;line-height:1.6;margin:0 0 12px">${nom}<br>Votre compte Libaku AI est créé, mais votre profil n'est pas encore terminé. Sans profil, Libaku ne peut pas encore vous envoyer ${pour} qui vous correspondent.</p>
<p style="font-size:15px;line-height:1.6;margin:0 0 12px">Il vous reste une seule étape : ${etape}</p>
<p style="margin:22px 0 10px"><a href="${lien}" style="background:#f7891f;color:#fff;text-decoration:none;font-weight:bold;padding:13px 22px;border-radius:24px;display:inline-block">Terminer mon inscription</a></p>
<div style="margin:26px 0 8px;padding:16px;border:1px solid #e3e8f2;border-radius:12px;background:#fafbfe">
<p style="font-size:15px;font-weight:bold;margin:0 0 4px">Qu'est-ce qui vous a arrêté ?</p>
<p style="font-size:13px;color:#5b6b8c;margin:0 0 10px">Un seul clic suffit, cela nous aide beaucoup à améliorer Libaku :</p>
${Object.entries(RAISONS).map(([k, t]) => `<a href="${lienBlocage(SITE, u.id, k)}" style="display:block;margin:6px 0;padding:10px 12px;border:1px solid #d5dcea;border-radius:10px;color:#071a45;text-decoration:none;font-size:14px;background:#fff">${esc(t)}</a>`).join("")}
</div>
<p style="font-size:13px;color:#5b6b8c;margin:14px 0 0">Connectez-vous avec votre adresse ${esc(u.email)} et le mot de passe choisi à l'inscription. Une question ? Répondez simplement à cet e-mail. Libaku est gratuit pendant la phase pilote.</p>`;
    try {
      await envoyerMail({ a: u.email, sujet: "Votre profil Libaku AI vous attend", html: gabarit("Plus qu'une étape pour recevoir vos opportunités", corps),
        texte: `Terminez votre inscription sur Libaku AI : ${lien}` });
      await db.auth.admin.updateUserById(u.id, { app_metadata: { ...(u.app_metadata ?? {}), relances: { n: suivi.n + 1, date: aujourdhui } } });
      relances++;
    } catch (e) {
      console.error(`Relance non envoyee a ${u.email} :`, e.message);
    }
  }
  return { relances, relances_terminees: terminees };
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
<p style="font-size:15px;margin:14px 0 6px">⏳ <b>${inacheves.length}</b> inscription${inacheves.length > 1 ? "s" : ""} inachevée${inacheves.length > 1 ? "s" : ""} · <b>${bilanAlertes?.relances ?? 0}</b> rappel${(bilanAlertes?.relances ?? 0) > 1 ? "s" : ""} envoyé${(bilanAlertes?.relances ?? 0) > 1 ? "s" : ""} ce matin</p>
<ul style="padding-left:18px;font-size:14px;margin:0 0 14px">${inacheves.slice(0, 20).map((u) => li(`${esc(u.user_metadata?.full_name || "—")} · ${typeDe(u.user_metadata?.profil_type)} · ${esc(u.email)} · ${(u.app_metadata?.relances?.n ?? 0)}/5 rappel(s)${u.app_metadata?.blocage ? ` · <b>bloqué : ${esc(RAISONS[u.app_metadata.blocage.raison] ?? "?")}</b>` : ""}`)).join("") || li("Aucune")}</ul>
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
  const bilan = { ...(await envoyerAlertes({ jusqua })), ...(await relancerInacheves({ jusqua })) };
  let admin = false;
  try { admin = await envoyerBilanAdmin(bilan); } catch (e) { console.error("Bilan admin non envoye :", e.message); }
  await db.from("app_settings").upsert({ key: "alertes", value: { date: aujourdhui, ...bilan, bilan_admin: admin }, updated_at: new Date().toISOString() });
  return { ...bilan, bilan_admin: admin };
}
