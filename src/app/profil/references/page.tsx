import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { organisationActive } from "@/lib/organisation";
import { BoutonImprimer } from "@/components/BoutonImprimer";

export const metadata = { title: "Fiche de références — Libaku AI" };

const ROLES: Record<string, string> = { titulaire: "Titulaire", consortium: "En consortium", sous_traitant: "Sous-traitant" };

// Fiche de references de l'organisation, prete a joindre aux dossiers (impression / PDF).
export default async function FicheReferences() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/connexion");
  const { active } = await organisationActive();
  if (!active) redirect("/demarrage");

  const [{ data: org }, { data: refs }] = await Promise.all([
    supabase.from("organizations").select("name, legal_status, city, province, website, description, logo_url, sectors").eq("id", active.organization_id).single(),
    supabase.from("org_experiences").select("title, client, funder, country, year_start, year_end, amount_usd, role, description").eq("organization_id", active.organization_id).order("year_end", { ascending: false, nullsFirst: false }),
  ]);
  const liste = refs ?? [];
  const total = liste.reduce((t, r) => t + (Number(r.amount_usd) || 0), 0);
  const periode = (a: number | null, b: number | null) => (a && b && a !== b ? `${a} – ${b}` : String(b ?? a ?? "—"));

  return (
    <div className="rapport-page">
      <div className="rapport-outils">
        <Link href="/profil#references" className="btn btn-blanc">← Retour au profil</Link>
        <span className="discret">Ajoutez ou modifiez vos références depuis le profil : la fiche se met à jour seule.</span>
        <BoutonImprimer />
      </div>

      <article className="rapport">
        <header className="rapport-entete">
          <div className="rapport-marques">
            {org?.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={org.logo_url} alt={`Logo ${org.name}`} className="rapport-logo-libaku" />
            ) : <strong style={{ fontFamily: "var(--titre)", fontSize: 22 }}>{org?.name}</strong>}
          </div>
          <div className="rapport-meta">
            <span>FICHE DE RÉFÉRENCES</span>
            <span>{new Date().toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}</span>
          </div>
        </header>

        <section className="rapport-titre">
          <p className="rapport-sur">{[org?.legal_status, [org?.city, org?.province].filter(Boolean).join(", ")].filter(Boolean).join(" · ")}</p>
          <h1>{org?.name}</h1>
          {org?.description && <p className="rapport-pour">{org.description}</p>}
        </section>

        <section className="rapport-decision" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
          <div><span className="rapport-etiquette">Références</span><strong>{liste.length}</strong></div>
          <div><span className="rapport-etiquette">Montant cumulé</span><strong className="rapport-petit">{total ? `${Math.round(total).toLocaleString("fr-FR")} USD` : "—"}</strong></div>
          <div><span className="rapport-etiquette">Domaines</span><strong className="rapport-petit">{(org?.sectors ?? []).slice(0, 3).join(" · ") || "—"}</strong></div>
        </section>

        <section className="rapport-bloc">
          <h2><span>1</span>Références réalisées</h2>
          {liste.length === 0 ? (
            <p>Aucune référence enregistrée. <Link href="/profil#references">Ajoutez vos missions réalisées</Link>.</p>
          ) : (
            <table className="rapport-table rapport-actions refs-table">
              <thead><tr><th>Mission</th><th>Client / bailleur</th><th>Rôle</th><th>Période</th><th>Montant</th></tr></thead>
              <tbody>
                {liste.map((r, i) => (
                  <tr key={i}>
                    <td><b>{r.title}</b>{r.description && <span className="refs-desc">{r.description}</span>}</td>
                    <td>{[r.client, r.funder].filter(Boolean).join(" — ") || "—"}{r.country ? <span className="refs-desc">{r.country}</span> : null}</td>
                    <td>{r.role ? ROLES[r.role] ?? r.role : "—"}</td>
                    <td>{periode(r.year_start, r.year_end)}</td>
                    <td>{r.amount_usd ? `${Number(r.amount_usd).toLocaleString("fr-FR")} USD` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <footer className="rapport-pied">
          <p>Attestations de bonne exécution disponibles sur demande.{org?.website ? ` · ${org.website}` : ""}</p>
          <p>Fiche générée avec Libaku AI.</p>
        </footer>
      </article>
    </div>
  );
}
