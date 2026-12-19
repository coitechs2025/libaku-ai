// Petite enquete envoyee aux inscriptions inachevees : « Qu'est-ce qui vous a arrete ? »
// Chaque reponse est un lien signe (un clic, sans connexion) ; elle est rangee dans app_metadata.blocage.
import { createHmac } from "node:crypto";

export const RAISONS = {
  cv: "Je n'ai pas mon CV en PDF sous la main",
  long: "Le formulaire est trop long",
  erreur: "J'ai eu une erreur, la page ne marchait pas",
  comprendre: "Je n'ai pas compris ce qu'il fallait faire",
  temps: "Pas eu le temps, je reviendrai",
  interet: "Libaku ne correspond pas à ce que je cherche",
};

export function signer(userId, raison) {
  const cle = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  return createHmac("sha256", cle).update(`blocage:${userId}:${raison}`).digest("hex").slice(0, 24);
}

export function lienBlocage(site, userId, raison) {
  return `${site}/api/blocage?u=${encodeURIComponent(userId)}&r=${raison}&s=${signer(userId, raison)}`;
}
