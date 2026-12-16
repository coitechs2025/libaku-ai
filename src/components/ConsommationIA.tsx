import { clientAdmin } from "@/lib/paiements";
import { coutUsd, TARIF_PAR_MTOK } from "@/lib/ia";
import { enregistrerSoldeIA } from "@/app/paiement";

type Ligne = { kind: string; input_tokens: number; output_tokens: number; created_at: string };

const jourKin = (d: string | Date) => new Date(d).toLocaleDateString("fr-CA", { timeZone: "Africa/Kinshasa" });
const usd = (n: number) => `${n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: n < 1 ? 3 : 2 })} $`;

// Suivi de la consommation de credits IA (administration uniquement).
export async function ConsommationIA() {
  const admin = clientAdmin();
  const depuis = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const [{ data }, { data: solde }] = await Promise.all([
    admin.from("ai_usage").select("kind, input_tokens, output_tokens, created_at").gte("created_at", depuis).order("created_at").limit(20000),
    admin.from("app_settings").select("value").eq("key", "solde_ia").maybeSingle(),
  ]);
  const lignes = (data ?? []) as Ligne[];

  const parJour = new Map<string, { extraction: number; analyse: number; redaction: number; entree: number; sortie: number }>();
  for (let i = 13; i >= 0; i--) parJour.set(jourKin(new Date(Date.now() - i * 86_400_000)), { extraction: 0, analyse: 0, redaction: 0, entree: 0, sortie: 0 });
  for (const l of lignes) {
    const j = parJour.get(jourKin(l.created_at));
    if (!j) continue;
    j[l.kind as "extraction" | "analyse" | "redaction"]++;
    j.entree += l.input_tokens; j.sortie += l.output_tokens;
  }

  const cout7 = lignes.filter((l) => new Date(l.created_at).getTime() > Date.now() - 7 * 86_400_000)
    .reduce((t, l) => t + coutUsd(l.input_tokens, l.output_tokens), 0);
  const premier = lignes[0] ? new Date(lignes[0].created_at).getTime() : Date.now();
  const joursSuivis = Math.max(1, Math.min(7, (Date.now() - premier) / 86_400_000));
  const moyenneJour = cout7 / joursSuivis;
  const cout30 = lignes.reduce((t, l) => t + coutUsd(l.input_tokens, l.output_tokens), 0);

  const ref = solde?.value as { montant: number; date: string } | undefined;
  const depense = ref ? lignes.filter((l) => l.created_at >= ref.date).reduce((t, l) => t + coutUsd(l.input_tokens, l.output_tokens), 0) : 0;
  const reste = ref ? Math.max(0, ref.montant - depense) : null;
  const joursRestants = reste !== null && moyenneJour > 0 ? Math.floor(reste / moyenneJour) : null;

  return (
    <section style={{ marginTop: 36 }}>
      <h2 style={{ fontSize: 22 }}>Consommation IA (crédits Anthropic)</h2>
      <div className="cand-chiffres">
        <div><strong>{reste !== null ? usd(reste) : "—"}</strong><span>solde estimé{ref ? ` (relevé : ${usd(ref.montant)} le ${new Date(ref.date).toLocaleDateString("fr-FR")})` : ""}</span></div>
        <div><strong>{usd(moyenneJour)}</strong><span>coût moyen par jour (7 derniers jours)</span></div>
        <div><strong>{joursRestants !== null ? `${joursRestants} j` : "—"}</strong><span>avant épuisement au rythme actuel</span></div>
        <div><strong>{usd(moyenneJour * 30)}</strong><span>budget mensuel à prévoir</span></div>
      </div>
      {joursRestants !== null && joursRestants <= 5 && (
        <p className="abo-message erreur">Crédit bientôt épuisé : rechargez dans la Console Claude (page Billing) pour ne pas interrompre la collecte et les analyses.</p>
      )}

      <form action={enregistrerSoldeIA} className="carte" style={{ marginTop: 14, display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
        <label htmlFor="montant" style={{ fontSize: 14, fontWeight: 600 }}>Solde affiché dans la Console (Billing), en USD :</label>
        <input id="montant" name="montant" inputMode="decimal" placeholder="ex. 4,85" style={{ width: 120 }} required />
        <button className="btn btn-blanc">Enregistrer</button>
        <small className="discret" style={{ flexBasis: "100%" }}>À renseigner après chaque achat ou de temps en temps : Libaku déduit ensuite la consommation réelle pour estimer le solde.</small>
      </form>

      <table className="tableau-simple" style={{ marginTop: 14 }}>
        <thead><tr><th>Jour</th><th>Annonces lues</th><th>Analyses</th><th>Premiers jets</th><th>Tokens (entrée / sortie)</th><th>Coût estimé</th></tr></thead>
        <tbody>
          {[...parJour.entries()].reverse().map(([jour, j]) => (
            <tr key={jour}>
              <td>{new Date(`${jour}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" })}</td>
              <td>{j.extraction}</td><td>{j.analyse}</td><td>{j.redaction}</td>
              <td>{j.entree.toLocaleString("fr-FR")} / {j.sortie.toLocaleString("fr-FR")}</td>
              <td>{usd(coutUsd(j.entree, j.sortie))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="discret" style={{ fontSize: 13, marginTop: 8 }}>
        Total sur 30 jours : {usd(cout30)}. Calcul sur les tokens réellement consommés, au tarif de {TARIF_PAR_MTOK.entree} $ / {TARIF_PAR_MTOK.sortie} $ par million
        de tokens (entrée / sortie). Le montant exact facturé reste celui de la page Cost de la Console. Suivi actif depuis le 16 décembre 2026.
      </p>
    </section>
  );
}
