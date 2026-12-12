import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { deconnexion, mettreAJourSuivi, signalerErreur } from "../actions";

type Opportunite = {
  id: string;
  title: string;
  issuer: string | null;
  family: "marche" | "subvention" | "innovation";
  opp_type: string | null;
  deadline: string | null;
  url: string;
  summary_fr: string | null;
  amount_usd: number | null;
  is_dilutive: boolean | null;
};

type Correspondance = {
  id: string;
  score: number;
  explanation: string | null;
  status: string;
  is_favorite: boolean;
  feedback: string | null;
  missing_documents: string[];
  opportunities: Opportunite | null;
};

const FAMILLES: Record<string, string> = {
  marche: "Marchés",
  subvention: "Subventions",
  innovation: "Innovation et startups",
};

function joursRestants(deadline: string | null) {
  if (!deadline) return null;
  return Math.ceil((new Date(deadline).getTime() - Date.now()) / 86_400_000);
}

export default async function TableauDeBord({
  searchParams,
}: {
  searchParams: Promise<{ famille?: string }>;
}) {
  const { famille } = await searchParams;
  const supabase = await createClient();

  const { data: membre } = await supabase
    .from("members")
    .select("organization_id, organizations(name)")
    .limit(1)
    .maybeSingle();
  if (!membre) redirect("/demarrage");

  let requete = supabase
    .from("matches")
    .select(
      "id, score, explanation, status, is_favorite, feedback, missing_documents, opportunities!inner(id, title, issuer, family, opp_type, deadline, url, summary_fr, amount_usd, is_dilutive)"
    )
    .eq("organization_id", membre.organization_id)
    .neq("status", "ignore")
    .order("score", { ascending: false })
    .limit(60);
  if (famille && FAMILLES[famille]) requete = requete.eq("opportunities.family", famille);

  const { data, error } = await requete;
  const lignes = (data ?? []) as unknown as Correspondance[];
  const nomEntreprise =
    (membre.organizations as unknown as { name: string } | null)?.name ?? "Votre entreprise";

  return (
    <main className="conteneur">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1>{nomEntreprise}</h1>
        <div>
          <Link href="/profil" className="discret">Profil</Link>{" "}
          <form action={deconnexion} style={{ display: "inline" }}>
            <button className="discret" style={{ background: "none", border: 0, cursor: "pointer" }}>
              Se déconnecter
            </button>
          </form>
        </div>
      </div>

      <p>
        <Link href="/tableau-de-bord" className="pastille">Tout</Link>
        {Object.entries(FAMILLES).map(([cle, nom]) => (
          <Link key={cle} href={`/tableau-de-bord?famille=${cle}`} className="pastille">{nom}</Link>
        ))}
      </p>

      {error && <p className="erreur">{error.message}</p>}
      {lignes.length === 0 && (
        <div className="carte">
          Aucune opportunité pour l'instant. La collecte tourne toutes les 2 heures : complétez
          votre <Link href="/profil">profil</Link> pour de meilleurs résultats.
        </div>
      )}

      {lignes.map((m) => {
        const o = m.opportunities;
        if (!o) return null;
        const jours = joursRestants(o.deadline);
        return (
          <article key={m.id} className="carte">
            <div style={{ display: "flex", gap: 12, alignItems: "baseline" }}>
              <span className="score">{m.score}</span>
              <div style={{ flex: 1 }}>
                <a href={o.url} target="_blank" rel="noopener noreferrer"><strong>{o.title}</strong></a>
                <div className="discret">
                  {o.issuer ?? "Organisme non précisé"}
                  {" · "}
                  <span className="pastille">{FAMILLES[o.family]}</span>
                  {o.family === "innovation" && o.is_dilutive === false && (
                    <span className="pastille">Sans prise de participation</span>
                  )}
                  {o.family === "innovation" && o.is_dilutive === true && (
                    <span className="pastille">Contre des parts</span>
                  )}
                  {o.amount_usd ? <span className="pastille">{Math.round(o.amount_usd).toLocaleString("fr-FR")} $</span> : null}
                </div>
                {jours !== null && (
                  <div className={jours <= 7 ? "urgent" : "discret"}>
                    {jours >= 0 ? `Date limite dans ${jours} jour(s)` : "Date limite passée"}
                  </div>
                )}
                {o.summary_fr && <p>{o.summary_fr}</p>}
                {m.explanation && <p className="discret">Pourquoi : {m.explanation}</p>}
                {m.missing_documents.length > 0 && (
                  <p className="urgent">Pièces à vérifier : {m.missing_documents.join(", ")}</p>
                )}
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <form action={mettreAJourSuivi}>
                    <input type="hidden" name="match_id" value={m.id} />
                    <input type="hidden" name="champ" value="favori" />
                    <input type="hidden" name="valeur" value={String(!m.is_favorite)} />
                    <button className="pastille">{m.is_favorite ? "★ Favori" : "☆ Sauvegarder"}</button>
                  </form>
                  <form action={mettreAJourSuivi}>
                    <input type="hidden" name="match_id" value={m.id} />
                    <input type="hidden" name="champ" value="feedback" />
                    <input type="hidden" name="valeur" value="pertinent" />
                    <button className="pastille">👍 Pertinent</button>
                  </form>
                  <form action={mettreAJourSuivi}>
                    <input type="hidden" name="match_id" value={m.id} />
                    <input type="hidden" name="champ" value="feedback" />
                    <input type="hidden" name="valeur" value="pas_pertinent" />
                    <button className="pastille">👎 Pas pertinent</button>
                  </form>
                  <form action={signalerErreur}>
                    <input type="hidden" name="opportunity_id" value={o.id} />
                    <input type="hidden" name="reason" value="autre" />
                    <button className="pastille">Signaler une erreur</button>
                  </form>
                </div>
              </div>
            </div>
          </article>
        );
      })}
    </main>
  );
}
