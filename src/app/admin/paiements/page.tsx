import Link from "next/link";
import { redirect } from "next/navigation";
import { CoquilleApp } from "@/components/CoquilleApp";
import { AdresseSms } from "@/components/AdresseSms";
import { ConsommationIA } from "@/components/ConsommationIA";
import { createClient } from "@/lib/supabase/server";
import { estAdminPlateforme, phasePilote } from "@/lib/acces";
import { formule } from "@/lib/formules";
import { clientAdmin, montantRecuDuSms, OPERATEURS, tauxCdf } from "@/lib/paiements";
import { basculerIA, basculerPilote, enregistrerTaux, rejeterDemande, validerDemande } from "../../paiement";
import { iaDisponible } from "@/lib/ia";

export const metadata = { title: "Administration des paiements — Libaku AI" };
export const dynamic = "force-dynamic";

const quand = (d: string) => new Date(d).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kinshasa" });

export default async function AdminPaiements() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/connexion");
  if (!(await estAdminPlateforme(supabase, user.id))) redirect("/tableau-de-bord");

  const admin = clientAdmin();
  const iaActive = await iaDisponible();
  const pilote = await phasePilote();
  const [{ data: attente }, { data: traitees }, { data: sms }, { data: jeton }, taux, { data: orgs }] = await Promise.all([
    admin.from("payment_requests").select("*, organizations(name)").eq("status", "en_attente").order("created_at"),
    admin.from("payment_requests").select("*, organizations(name)").neq("status", "en_attente").order("validated_at", { ascending: false }).limit(15),
    admin.from("payment_sms").select("*").order("received_at", { ascending: false }).limit(20),
    admin.from("app_settings").select("updated_at").eq("key", "sms_jeton").maybeSingle(),
    tauxCdf(admin),
    admin.from("organizations").select("name, plan, billing_exempt, trial_ends_at, paid_until").order("created_at", { ascending: false }).limit(50),
  ]);
  const nomOp = (c: string) => OPERATEURS[c as keyof typeof OPERATEURS]?.nom ?? c;
  const etat = (o: { billing_exempt: boolean; paid_until: string | null; trial_ends_at: string | null }) =>
    o.billing_exempt ? "Exemptée" : o.paid_until && new Date(o.paid_until) > new Date() ? `Abonnée jusqu'au ${new Date(o.paid_until).toLocaleDateString("fr-FR")}` : o.trial_ends_at ? "Essai terminé (verrouillée)" : "Essai en cours";

  return (
    <CoquilleApp actif="admin">
      <nav className="admin-onglets" aria-label="Administration">
        <Link href="/admin">Vue d'ensemble</Link>
        <Link href="/admin/paiements" className="on">Paiements & IA</Link>
      </nav>
      <h1 style={{ fontSize: "clamp(28px, 3.4vw, 40px)", fontWeight: 800 }}>Paiements & IA</h1>
      <p className="discret" style={{ marginTop: 8 }}>Visible uniquement par les administrateurs de CO ITECH SOLUTIONS.</p>
      <section className={`carte ia-interrupteur ${pilote ? "on" : "off"}`} style={{ marginTop: 24 }}>
        <div>
          <strong>Phase pilote : {pilote ? "en cours — tout est gratuit" : "terminée — abonnements actifs"}</strong>
          <p className="discret" style={{ margin: "4px 0 0", fontSize: 14 }}>
            {pilote
              ? "Tous les inscrits (organisations et consultants) ont accès à tout le service, sans paiement ni verrou. Garde-fous mensuels par profil : analyses illimitées, 20 premiers jets, 20 CV adaptés, 10 offres."
              : "Essai gratuit limité puis abonnement payant par Mobile Money, selon les formules de la page Tarifs."}
          </p>
        </div>
        <form action={basculerPilote}>
          <input type="hidden" name="actif" value={pilote ? "0" : "1"} />
          <button className={pilote ? "btn btn-blanc" : "btn btn-foret"}>{pilote ? "Terminer le pilote" : "Relancer le pilote"}</button>
        </form>
      </section>
      <section className={`carte ia-interrupteur ${iaActive ? "on" : "off"}`} style={{ marginTop: 16 }}>
        <div>
          <strong>Intelligence artificielle : {iaActive ? "activée" : "en pause"}</strong>
          <p className="discret" style={{ margin: "4px 0 0", fontSize: 14 }}>
            {iaActive
              ? "Analyse d'éligibilité, premier jet et lecture des nouvelles annonces fonctionnent."
              : "Boutons d'analyse et de rédaction remplacés par un message ; aucune annonce lue par l'IA ; aucun quota consommé. Les pages collectées restent en attente."}
          </p>
        </div>
        <form action={basculerIA}>
          <input type="hidden" name="actif" value={iaActive ? "0" : "1"} />
          <button className={iaActive ? "btn btn-blanc" : "btn btn-foret"}>{iaActive ? "Mettre l'IA en pause" : "Réactiver l'IA"}</button>
        </form>
      </section>
      <ConsommationIA />
      <h2 style={{ fontSize: 26, marginTop: 40 }}>Paiements des abonnés</h2>
      <p className="discret" style={{ marginTop: 8 }}>Les paiements confirmés par SMS s'activent seuls. Ceux qui restent ici attendent votre vérification.</p>

      <h2 style={{ fontSize: 22, marginTop: 28 }}>En attente ({attente?.length ?? 0})</h2>
      {(attente ?? []).length === 0 ? <p className="discret">Aucune déclaration en attente.</p> : (
        <table className="tableau-simple">
          <thead><tr><th>Reçue</th><th>Organisation</th><th>Formule</th><th>Montant dû</th><th>Opérateur · payeur</th><th>Référence</th><th>Décision</th></tr></thead>
          <tbody>
            {(attente ?? []).map((d) => (
              <tr key={d.id}>
                <td>{quand(d.created_at)}</td>
                <td>{(d.organizations as { name: string } | null)?.name}</td>
                <td>{formule(d.plan).nom} · {d.months} mois</td>
                <td><b>{d.amount_usd} USD</b></td>
                <td>{nomOp(d.operator)}<br /><span className="discret">{d.payer_phone}</span></td>
                <td style={{ fontFamily: "monospace" }}>{d.reference}</td>
                <td>
                  <form action={validerDemande} style={{ display: "inline" }}>
                    <input type="hidden" name="id" value={d.id} />
                    <button className="btn btn-foret" style={{ minHeight: 36, padding: "0 12px", fontSize: 13 }}>Valider</button>
                  </form>{" "}
                  <form action={rejeterDemande} style={{ display: "inline-flex", gap: 6, marginTop: 6 }}>
                    <input type="hidden" name="id" value={d.id} />
                    <input name="note" placeholder="Motif" style={{ minHeight: 36, width: 120, fontSize: 13 }} />
                    <button className="btn btn-blanc" style={{ minHeight: 36, padding: "0 12px", fontSize: 13 }}>Refuser</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <div className="admin-grille">
        <section className="carte">
          <h2 style={{ fontSize: 20 }}>Déblocage automatique par SMS</h2>
          <p style={{ fontSize: 14.5, lineHeight: 1.6, color: "var(--texte-2)" }}>
            Sur chaque téléphone qui reçoit les SMS de confirmation M-Pesa, Airtel Money ou Orange Money, installez une
            application Android de transfert de SMS vers une adresse web (webhook), puis collez l'adresse ci-dessous.
            Chaque SMS reçu est comparé aux déclarations : même référence et montant suffisant → compte débloqué.
          </p>
          <p className="discret" style={{ fontSize: 13 }}>{jeton ? `Adresse active depuis le ${quand(jeton.updated_at)}.` : "Aucune adresse configurée : la validation se fait ici, à la main."}</p>
          <AdresseSms dejaConfiguree={!!jeton} />
        </section>
        <section className="carte">
          <h2 style={{ fontSize: 20 }}>Paiements en francs congolais</h2>
          <p style={{ fontSize: 14.5, color: "var(--texte-2)" }}>
            Taux utilisé pour convertir un SMS en CDF : <b>{taux ? `1 USD = ${taux.toLocaleString("fr-FR")} CDF` : "non défini (les paiements en CDF restent à valider à la main)"}</b>
          </p>
          <form action={enregistrerTaux} style={{ display: "flex", gap: 8 }}>
            <input name="taux" inputMode="decimal" placeholder="ex. 2850" style={{ flex: 1 }} />
            <button className="btn btn-blanc">Enregistrer</button>
          </form>
        </section>
      </div>

      <h2 style={{ fontSize: 22, marginTop: 32 }}>Derniers SMS reçus</h2>
      {(sms ?? []).length === 0 ? <p className="discret">Aucun SMS transféré pour l'instant.</p> : (
        <table className="tableau-simple">
          <thead><tr><th>Reçu</th><th>Expéditeur</th><th>Texte</th><th>Montant lu</th><th>Utilisé</th></tr></thead>
          <tbody>
            {(sms ?? []).map((s) => {
              const m = montantRecuDuSms(s.body, taux);
              return (
                <tr key={s.id}><td>{quand(s.received_at)}</td><td>{s.sender ?? "—"}</td><td style={{ fontSize: 13 }}>{s.body}</td><td>{m ? `${m.toFixed(2)} USD` : "—"}</td><td>{s.matched_request ? "Oui" : "Non"}</td></tr>
              );
            })}
          </tbody>
        </table>
      )}

      <h2 style={{ fontSize: 22, marginTop: 32 }}>Dernières décisions</h2>
      {(traitees ?? []).length === 0 ? <p className="discret">Aucune.</p> : (
        <table className="tableau-simple">
          <thead><tr><th>Date</th><th>Organisation</th><th>Formule</th><th>Montant</th><th>Référence</th><th>Statut</th></tr></thead>
          <tbody>
            {(traitees ?? []).map((d) => (
              <tr key={d.id}>
                <td>{d.validated_at ? quand(d.validated_at) : "—"}</td>
                <td>{(d.organizations as { name: string } | null)?.name}</td>
                <td>{formule(d.plan).nom} · {d.months} mois</td>
                <td>{d.amount_usd} USD</td>
                <td style={{ fontFamily: "monospace" }}>{d.reference}</td>
                <td>{d.status === "valide" ? `Validé (${d.validated_by === "sms" ? "SMS automatique" : "manuel"})` : `Refusé${d.admin_note ? ` — ${d.admin_note}` : ""}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h2 style={{ fontSize: 22, marginTop: 32 }}>Organisations</h2>
      <table className="tableau-simple">
        <thead><tr><th>Organisation</th><th>Formule</th><th>Accès</th></tr></thead>
        <tbody>
          {(orgs ?? []).map((o) => <tr key={o.name}><td>{o.name}</td><td>{formule(o.plan).nom}</td><td>{etat(o)}</td></tr>)}
        </tbody>
      </table>
    </CoquilleApp>
  );
}
