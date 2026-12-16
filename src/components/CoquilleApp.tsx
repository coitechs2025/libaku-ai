import Link from "next/link";
import { Logo } from "./Logo";
import { IcoColonnes, IcoDoc, IcoGrille, IcoProfil, IcoSignet } from "./Icones";
import { choisirOrganisation, deconnexion } from "@/app/actions";
import { organisationActive } from "@/lib/organisation";
import { createClient } from "@/lib/supabase/server";
import { accesOrganisation, estAdminPlateforme } from "@/lib/acces";

type Page = "opportunites" | "sauvegardes" | "candidatures" | "profil" | "abonnement" | "admin";

// Mise en page de l'espace connecte : menu lateral vert foret, selecteur
// d'organisation (jusqu'a 3 par compte) et contenu.
export async function CoquilleApp({ actif, children }: { actif: Page; children: React.ReactNode }) {
  const { active, liste } = await organisationActive();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const [admin, acces, typeOrg] = await Promise.all([
    user ? estAdminPlateforme(supabase, user.id) : Promise.resolve(false),
    active ? accesOrganisation(supabase, active.organization_id) : Promise.resolve(null),
    active ? supabase.from("organizations").select("org_type").eq("id", active.organization_id).maybeSingle().then((r) => r.data?.org_type ?? null) : Promise.resolve(null),
  ]);
  const consultant = typeOrg === "consultant";
  const cls = (p: Page) => (p === actif ? "actif" : undefined);
  const initiales = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((m) => m[0]).join("").toUpperCase();

  return (
    <div className="app">
      <aside className="barre">
        <Logo href="/tableau-de-bord" />


        <nav aria-label="Navigation principale">
          <Link href="/tableau-de-bord" className={cls("opportunites")}><IcoGrille />Opportunités</Link>
          <Link href="/tableau-de-bord?vue=sauvegardes" className={cls("sauvegardes")}><IcoSignet />Sauvegardées</Link>
          <Link href="/candidatures" className={cls("candidatures")}><IcoColonnes />Candidatures</Link>
          {consultant ? (
            <Link href="/profil#cv"><IcoDoc />Mon CV</Link>
          ) : (
            <>
              <Link href="/profil/references"><IcoDoc />Fiche de références</Link>
              <Link href="/profil#registre"><IcoDoc />Documents légaux</Link>
            </>
          )}
          <Link href="/profil" className={cls("profil")}><IcoProfil />{consultant ? "Mon profil" : "Profil de l'organisation"}</Link>
          <Link href="/abonnement" className={cls("abonnement")}><IcoDoc />Abonnement{acces?.mode === "essai" && <span className="pastille-alerte">à activer</span>}</Link>
          {admin && <Link href="/admin" className={cls("admin")}><IcoColonnes />Pilotage (CO ITECH)</Link>}
        </nav>
        <div className="encart">
          <strong>Alertes e-mail et WhatsApp</strong>
          <div>Activation avec l'adresse d'envoi libaku.com. En attendant : rappels via votre calendrier.</div>
        </div>
        <form action={deconnexion}>
          <button type="submit">Se déconnecter</button>
        </form>
      </aside>
      <main className="principal">
        {/* Espace de l'organisation : en haut a droite, separe du logo Libaku AI (menu de gauche). */}
        <div className="barre-org">
        {active && (
          <details className="orgs">
            <summary>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <span className="orgs-pastille">{active.logo ? <img src={active.logo} alt="" /> : initiales(active.nom)}</span>
              <span className="orgs-nom">{active.nom}<small>{liste.length} organisation{liste.length > 1 ? "s" : ""} · changer</small></span>
            </summary>
            <div className="orgs-menu">
              {liste.map((o) => (
                <form key={o.organization_id} action={choisirOrganisation}>
                  <input type="hidden" name="organization_id" value={o.organization_id} />
                  <button className={o.organization_id === active.organization_id ? "on" : undefined}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <span className="orgs-pastille">{o.logo ? <img src={o.logo} alt="" /> : initiales(o.nom)}</span>{o.nom}
                  </button>
                </form>
              ))}
              {liste.length < 3 && <Link href="/demarrage" className="orgs-ajout">+ Ajouter une organisation</Link>}
            </div>
          </details>
        )}
        </div>
        {children}
      </main>
    </div>
  );
}
