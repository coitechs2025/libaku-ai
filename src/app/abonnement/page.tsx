import Link from "next/link";
import { redirect } from "next/navigation";
import { CoquilleApp } from "@/components/CoquilleApp";
import { createClient } from "@/lib/supabase/server";
import { organisationActive } from "@/lib/organisation";
import { accesOrganisation } from "@/lib/acces";
import { formule, formulesPour } from "@/lib/formules";
import { BENEFICIAIRE, DUREES, OPERATEURS, WHATSAPP_ADMIN } from "@/lib/paiements";
import { declarerPaiement } from "../paiement";

export const metadata = { title: "Abonnement — Libaku AI" };

const MESSAGES: Record<string, [string, string]> = {
  active: ["ok", "Paiement confirmé : votre abonnement est actif. Toutes vos opportunités sont débloquées."],
  attente: ["info", "Déclaration enregistrée. Votre compte sera débloqué dès que le paiement est confirmé (automatiquement à la réception du SMS de l'opérateur, sinon par notre équipe)."],
  doublon: ["erreur", "Cette référence de transaction a déjà été déclarée."],
  reference: ["erreur", "Référence invalide : recopiez l'identifiant de transaction du SMS de confirmation (au moins 8 caractères, lettres et chiffres)."],
  telephone: ["erreur", "Numéro de téléphone invalide (ex. 0812345678)."],
  trop: ["erreur", "Trop de déclarations en attente. Patientez la vérification ou contactez-nous par WhatsApp."],
  exemptee: ["info", "Cette organisation n'a pas besoin d'abonnement."],
  formule: ["erreur", "Choisissez une formule."],
  duree: ["erreur", "Choisissez une durée."],
  operateur: ["erreur", "Choisissez l'opérateur utilisé."],
  erreur: ["erreur", "Enregistrement impossible. Réessayez."],
};

const STATUTS: Record<string, string> = { en_attente: "En attente de confirmation", valide: "Confirmé", rejete: "Refusé" };
const dateFr = (d: string) => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

export default async function Abonnement({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const { r } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/connexion");
  const { active } = await organisationActive();
  if (!active) redirect("/demarrage");

  const acces = await accesOrganisation(supabase, active.organization_id);
  const { data: demandes } = await supabase.from("payment_requests")
    .select("id, plan, months, amount_usd, operator, reference, status, created_at, validated_at, admin_note")
    .eq("organization_id", active.organization_id).order("created_at", { ascending: false }).limit(10);
  const enAttente = (demandes ?? []).find((d) => d.status === "en_attente");
  const message = r ? MESSAGES[r] : null;
  const { data: orgType } = await supabase.from("organizations").select("org_type").eq("id", active.organization_id).single();
  const estConsultant = orgType?.org_type === "consultant";
  const payantes = formulesPour(estConsultant ? "consultant" : "organisation");
  const texteWhatsApp = enAttente
    ? `Bonjour, je viens de payer l'abonnement Libaku AI (${formule(enAttente.plan).nom}, ${enAttente.months} mois, ${enAttente.amount_usd} USD) pour ${active.nom}. Référence : ${enAttente.reference}.`
    : `Bonjour, j'ai une question sur l'abonnement Libaku AI pour ${active.nom}.`;

  return (
    <CoquilleApp actif="abonnement">
      <p className="discret" style={{ margin: 0 }}>{active.nom}</p>
      <h1 style={{ fontSize: "clamp(28px, 3.4vw, 40px)", fontWeight: 800, marginTop: 6 }}>Abonnement</h1>

      <section className={`carte abo-etat ${acces.mode === "complet" ? "ok" : ""}`} style={{ marginTop: 24 }}>
        {acces.pilote ? (
          <p style={{ margin: 0 }}><b>Phase pilote : tout Libaku est gratuit.</b> Opportunités, analyses d'éligibilité, premiers jets et rapports sont offerts pendant le pilote. Aucun paiement n'est demandé ; nous vous préviendrons avant le lancement des abonnements.</p>
        ) : acces.exemptee ? (
          <p style={{ margin: 0 }}><b>Accès complet</b> — organisation de CO ITECH SOLUTIONS, sans abonnement.</p>
        ) : acces.mode === "complet" ? (
          <p style={{ margin: 0 }}><b>Abonnement {formule(acces.planEffectif).nom} actif</b> jusqu'au {dateFr(acces.payeJusqua!)}. Toutes les opportunités sont débloquées.</p>
        ) : (
          <>
            <p style={{ margin: 0 }}><b>Essai gratuit terminé.</b> Votre première collecte reste consultable ; les nouvelles opportunités trouvées pour vous sont verrouillées jusqu'à l'activation d'un abonnement.</p>
            {acces.payeJusqua && <p className="discret" style={{ margin: "8px 0 0" }}>Votre dernier abonnement a pris fin le {dateFr(acces.payeJusqua)}.</p>}
          </>
        )}
      </section>

      {message && <p className={`abo-message ${message[0]}`} role="status">{message[1]}</p>}

      {!acces.exemptee && !acces.pilote && (
        <>
          <h2 style={{ fontSize: 22, marginTop: 36 }}>1. Payez par Mobile Money</h2>
          <p className="discret" style={{ marginTop: 6 }}>Envoyez le montant exact en <b>USD</b> à l'un de ces numéros. Bénéficiaire : <b>{BENEFICIAIRE}</b>.</p>
          <div className="abo-operateurs">
            {Object.entries(OPERATEURS).map(([code, o]) => (
              <div key={code} className={`abo-operateur op-${code}`}>
                <span>{o.nom}</span>
                <strong>{o.numero.replace(/(\d{4})(\d{3})(\d{3})/, "$1 $2 $3")}</strong>
                <small>{BENEFICIAIRE}</small>
              </div>
            ))}
          </div>
          <div className="abo-tarifs">
            {payantes.map((f) => (
              <div key={f.code}><b>Niveau {f.niveau} · {f.nom}</b> — {f.prixMensuelUsd} USD par mois · <span className="discret">{f.accroche}</span></div>
            ))}
            <div className="discret">Montant à envoyer = prix mensuel × nombre de mois. <Link href={estConsultant ? "/tarifs?pour=consultants" : "/tarifs"}>Comparer les formules</Link></div>
          </div>

          <h2 id="declarer" style={{ fontSize: 22, marginTop: 36 }}>2. Déclarez votre paiement</h2>
          <p className="discret" style={{ marginTop: 6 }}>
            Recopiez la référence de transaction du SMS de confirmation que vous avez reçu. Le déblocage est automatique dès que
            le paiement est confirmé.
          </p>
          <form action={declarerPaiement} className="carte abo-form">
            <div className="grille-champs">
              <div className="champ">
                <label htmlFor="plan">Formule</label>
                <select id="plan" name="plan" defaultValue={payantes[0].code} required>
                  {payantes.map((f) => <option key={f.code} value={f.code}>{f.nom} — {f.prixMensuelUsd} USD / mois</option>)}
                </select>
              </div>
              <div className="champ">
                <label htmlFor="mois">Durée</label>
                <select id="mois" name="mois" defaultValue="1" required>
                  {DUREES.map((m) => <option key={m} value={m}>{m} mois</option>)}
                </select>
              </div>
              <div className="champ">
                <label htmlFor="operateur">Opérateur utilisé</label>
                <select id="operateur" name="operateur" required defaultValue="">
                  <option value="" disabled>Choisir…</option>
                  {Object.entries(OPERATEURS).map(([code, o]) => <option key={code} value={code}>{o.nom} — {o.numero}</option>)}
                </select>
              </div>
              <div className="champ">
                <label htmlFor="telephone">Numéro qui a payé</label>
                <input id="telephone" name="telephone" inputMode="tel" placeholder="0812345678" required />
              </div>
              <div className="champ" style={{ gridColumn: "1 / -1" }}>
                <label htmlFor="reference">Référence de transaction (dans le SMS de confirmation)</label>
                <input id="reference" name="reference" placeholder="ex. MP241216.1234.A12345" required autoComplete="off" />
                <small>Le montant est calculé automatiquement selon la formule et la durée choisies.</small>
              </div>
            </div>
            <button className="btn btn-foret">Déclarer mon paiement</button>
          </form>

          <p style={{ marginTop: 16 }}>
            Une question, ou un paiement non reconnu ?{" "}
            <a href={`https://wa.me/${WHATSAPP_ADMIN}?text=${encodeURIComponent(texteWhatsApp)}`} target="_blank" rel="noopener noreferrer">Écrivez-nous sur WhatsApp</a>.
          </p>

          {(demandes ?? []).length > 0 && (
            <>
              <h2 style={{ fontSize: 20, marginTop: 36 }}>Vos déclarations</h2>
              <table className="tableau-simple">
                <thead><tr><th>Date</th><th>Formule</th><th>Montant</th><th>Référence</th><th>Statut</th></tr></thead>
                <tbody>
                  {(demandes ?? []).map((d) => (
                    <tr key={d.id}>
                      <td>{dateFr(d.created_at)}</td>
                      <td>{formule(d.plan).nom} · {d.months} mois</td>
                      <td>{d.amount_usd} USD</td>
                      <td style={{ fontFamily: "monospace" }}>{d.reference}</td>
                      <td>{STATUTS[d.status] ?? d.status}{d.status === "rejete" && d.admin_note ? ` — ${d.admin_note}` : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </>
      )}
    </CoquilleApp>
  );
}
