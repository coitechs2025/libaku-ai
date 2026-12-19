// Envoi d'e-mails depuis noreply@libakuai.com (serveur SMTP Hostinger).
// Le mot de passe de la boite est lu dans la variable SMTP_PASSWORD (hPanel), jamais dans le code.
import nodemailer from "nodemailer";

let transport = null;
export function mailDisponible() {
  return !!process.env.SMTP_PASSWORD;
}
function obtenirTransport() {
  if (!transport) {
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.hostinger.com",
      port: Number(process.env.SMTP_PORT || 465),
      secure: true,
      auth: { user: process.env.SMTP_USER || "noreply@libakuai.com", pass: process.env.SMTP_PASSWORD },
    });
  }
  return transport;
}
export async function envoyerMail({ a, sujet, html, texte }) {
  if (!mailDisponible()) throw new Error("SMTP_PASSWORD absent");
  await obtenirTransport().sendMail({
    from: `"Libaku AI" <${process.env.SMTP_USER || "noreply@libakuai.com"}>`,
    replyTo: "contact@libakuai.com",
    to: a, subject: sujet, html, text: texte,
  });
}
