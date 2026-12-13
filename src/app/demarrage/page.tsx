import { creerEntreprise } from "../actions";
import { Logo } from "@/components/Logo";
import { createClient } from "@/lib/supabase/server";

export default async function Demarrage({
  searchParams,
}: {
  searchParams: Promise<{ erreur?: string }>;
}) {
  const { erreur } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const meta = (user?.user_metadata ?? {}) as { org_name?: string; full_name?: string };

  return (
    <main className="acces">
      <div className="contenu"><Logo /></div>
      <div className="acces-boite large">
        <h1>Présentez votre organisation</h1>
        <p className="intro">
          Ces informations permettent à l'IA de ne retenir que les opportunités qui vous concernent.
          Vous pourrez les compléter plus tard.
        </p>
        {erreur && <p className="erreur" style={{ color: "#ffb4a8" }}>{erreur}</p>}
        <form action={creerEntreprise} className="carte" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div className="grille-champs">
            <div className="champ"><label htmlFor="nom">Nom de l'organisation</label><input id="nom" name="nom" required defaultValue={meta.org_name ?? ""} /></div>
            <div className="champ"><label htmlFor="nom_membre">Votre nom</label><input id="nom_membre" name="nom_membre" autoComplete="name" defaultValue={meta.full_name ?? ""} /></div>
          </div>
          <div className="champ">
            <label htmlFor="type">Type</label>
            <select id="type" name="type" defaultValue="entreprise">
              <option value="entreprise">Entreprise / PME</option>
              <option value="cabinet">Cabinet de conseil</option>
              <option value="ong">ONG / ASBL</option>
              <option value="startup">Startup</option>
              <option value="universite">Université / centre de recherche</option>
            </select>
          </div>
          <div className="champ"><label htmlFor="secteurs">Secteurs</label><input id="secteurs" name="secteurs" placeholder="informatique, santé, éducation" /><small>Séparés par des virgules.</small></div>
          <div className="champ"><label htmlFor="mots_cles">Mots-clés de votre activité</label><input id="mots_cles" name="mots_cles" placeholder="logiciel, formation, audit, solaire" /></div>
          <div className="grille-champs">
            <div className="champ"><label htmlFor="pays">Pays d'intervention</label><input id="pays" name="pays" defaultValue="CD" /><small>Codes à 2 lettres : CD, CG, RW…</small></div>
            <div className="champ"><label htmlFor="whatsapp">WhatsApp</label><input id="whatsapp" name="whatsapp" placeholder="+243…" autoComplete="tel" /></div>
          </div>
          <div className="champ"><label htmlFor="email_alerte">E-mail pour l'alerte du matin</label><input id="email_alerte" name="email_alerte" type="email" autoComplete="email" defaultValue={user?.email ?? ""} /></div>
          <button className="btn btn-foret" style={{ alignSelf: "flex-start" }}>Créer mon espace</button>
        </form>
      </div>
    </main>
  );
}
