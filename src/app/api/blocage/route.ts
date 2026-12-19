import { clientAdmin } from "@/lib/paiements";
import { RAISONS, signer } from "../../../../worker/lib/blocages.mjs";
import { envoyerMail, mailDisponible } from "../../../../worker/lib/mail.mjs";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://libakuai.com";
const ADMIN = process.env.ADMIN_ALERT_EMAIL || "c.masimango@libakuai.com";
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

function page(titre: string, corps: string) {
  return new Response(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Libaku AI</title></head>
<body style="margin:0;background:#f4f6fb;font-family:Arial,sans-serif;color:#071a45"><div style="max-width:520px;margin:40px auto;background:#fff;border-radius:16px;padding:28px 24px;box-shadow:0 4px 20px rgba(7,26,69,.08)">
<p style="font-weight:bold;color:#f7891f;margin:0 0 6px">Libaku AI</p><h1 style="font-size:22px;margin:0 0 14px">${titre}</h1>${corps}</div></body></html>`,
    { headers: { "content-type": "text/html; charset=utf-8" } });
}
const bouton = (href: string, texte: string) =>
  `<p style="margin:22px 0 6px"><a href="${href}" style="background:#f7891f;color:#fff;text-decoration:none;font-weight:bold;padding:13px 22px;border-radius:24px;display:inline-block">${texte}</a></p>`;

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const u = q.get("u") ?? "", r = q.get("r") ?? "", s = q.get("s") ?? "";
  const raisons = RAISONS as Record<string, string>;
  if (!u || !raisons[r] || s !== signer(u, r)) return page("Lien invalide", `<p>Ce lien n'est plus valable. Vous pouvez nous écrire à <a href="mailto:contact@libakuai.com">contact@libakuai.com</a>.</p>`);

  const db = clientAdmin();
  const { data } = await db.auth.admin.getUserById(u);
  const user = data?.user;
  if (!user) return page("Lien invalide", `<p>Compte introuvable.</p>`);
  const deja = (user.app_metadata?.blocage as { raison?: string } | undefined)?.raison === r;
  if (!deja) {
    await db.auth.admin.updateUserById(u, { app_metadata: { ...(user.app_metadata ?? {}), blocage: { raison: r, date: new Date().toISOString() } } });
    if (mailDisponible()) {
      const nom = String(user.user_metadata?.full_name ?? user.email);
      try {
        await envoyerMail({ a: ADMIN, sujet: `Inscription inachevée : ${nom} a répondu`,
          html: `<p style="font-family:Arial;font-size:15px"><b>${esc(nom)}</b> (${esc(user.email ?? "")}, profil ${esc(String(user.user_metadata?.profil_type ?? "?"))}) explique ce qui l'a arrêté :<br><br>« ${esc(raisons[r])} »</p><p style="font-family:Arial"><a href="${SITE}/admin">Ouvrir le Pilotage</a></p>`,
          texte: `${nom} : ${raisons[r]}` });
      } catch { /* l'avis au gestionnaire n'est pas bloquant */ }
    }
  }

  const p = String(user.user_metadata?.profil_type ?? "");
  const demarrage = `${SITE}/demarrage${p ? `?profil=${p}` : ""}`;
  const suite: Record<string, string> = {
    cv: `<p>Pas de souci : le CV n'est <b>pas obligatoire</b>. Sur la page de démarrage, choisissez <b>« Remplir mon profil à la main »</b> : 2 minutes suffisent. Vous pourrez ajouter votre CV plus tard.</p>${bouton(demarrage, "Remplir mon profil à la main")}`,
    long: `<p>Merci, c'est noté : nous allons le raccourcir. En attendant, seuls quelques champs sont indispensables ; le reste peut être complété plus tard.</p>${bouton(demarrage, "Terminer en 2 minutes")}`,
    erreur: `<p>Désolés pour ce désagrément. Notre équipe est prévenue et va vous contacter. Vous pouvez aussi nous décrire l'erreur en répondant à notre e-mail, ou écrire à <a href="mailto:support@libakuai.com">support@libakuai.com</a>.</p>${bouton(demarrage, "Réessayer maintenant")}`,
    comprendre: `<p>Merci de nous le dire. Il suffit d'indiquer votre domaine et ce que vous recherchez : Libaku vous envoie ensuite, chaque matin, les offres qui vous correspondent. Notre équipe peut aussi vous guider : répondez simplement à notre e-mail.</p>${bouton(demarrage, "Reprendre pas à pas")}`,
    temps: `<p>Aucun problème ! Votre compte vous attend : il ne reste que 2 minutes pour terminer, quand vous voulez.</p>${bouton(demarrage, "Terminer mon inscription")}`,
    interet: `<p>Merci pour votre franchise. Pouvez-vous nous dire ce que vous cherchiez ? Répondez à notre e-mail ou écrivez à <a href="mailto:contact@libakuai.com">contact@libakuai.com</a> : vos remarques nous aident à améliorer Libaku.</p>`,
  };
  return page("Merci pour votre réponse !", suite[r]);
}
