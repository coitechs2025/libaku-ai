import { RAISONS } from "../../../worker/lib/blocages.mjs";
import { nomProfilIndividuel } from "@/lib/individus";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CoquilleApp } from "@/components/CoquilleApp";
import { createClient } from "@/lib/supabase/server";
import { calculerAcces, estAdminPlateforme, phasePilote, type OrgFacturation } from "@/lib/acces";
import { formule } from "@/lib/formules";
import { clientAdmin } from "@/lib/paiements";
import { iaDisponible } from "@/lib/ia";
import { envoyerAlertesMaintenant } from "@/app/paiement";

export const metadata = { title: "Pilotage — Libaku AI" };
export const dynamic = "force-dynamic";

const J = 86_400_000;
const dateFr = (d: string | null | undefined) => (d ? new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Kinshasa" }) : "—");
const quand = (d: string | null | undefined) => (d ? new Date(d).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kinshasa" }) : "—");
const usd = (n: number) => `${n.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} $`;

type Org = OrgFacturation & {
  id: string; name: string; created_at: string; org_type: string | null; description: string | null; sectors: string[] | null;
  keywords: string[] | null; countries: string[] | null; logo_url: string | null; whatsapp_number: string | null; alert_email: string | null;
  cv_path: string | null; education: string[] | null; profil_individuel: string | null; headline: string | null;
};

// Tableau de pilotage de CO ITECH SOLUTIONS : comptes, profils, essais, abonnements, paiements, collecte, IA.
export default async function Pilotage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/connexion");
  if (!(await estAdminPlateforme(supabase, user.id))) redirect("/tableau-de-bord");

  const admin = clientAdmin();
  // Espace utilise sur Supabase (plan gratuit : 500 Mo de base, 1 Go de fichiers).
  const { data: espaceBrut } = await admin.rpc("libaku_espace");
  const espace = (espaceBrut ?? { base: 0, fichiers: 0, nb_cv: 0, nb_fichiers: 0 }) as { base: number; fichiers: number; nb_cv: number; nb_fichiers: number };
  const depuis30 = new Date(Date.now() - 30 * J).toISOString();
  const [
    { data: orgsBrut }, { data: membres }, { data: refs }, { data: pieces }, { data: comptes },
    { data: demandes }, { data: matchs }, { data: sources }, { data: dernierCron }, enAttenteIA, iaActive,
    { count: nbOpps }, { count: oppsSemaine }, { data: reglageAlertes },
  ] = await Promise.all([
    admin.from("organizations").select("id, name, created_at, org_type, description, sectors, keywords, countries, logo_url, whatsapp_number, alert_email, plan, billing_exempt, trial_ends_at, paid_until, cv_path, education, profil_individuel, headline").order("created_at", { ascending: false }),
    admin.from("members").select("user_id, organization_id, role, full_name"),
    admin.from("org_experiences").select("organization_id"),
    admin.from("legal_info").select("organization_id"),
    admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    admin.from("payment_requests").select("id, organization_id, plan, months, amount_usd, status, created_at, validated_at, validated_by"),
    admin.from("matches").select("organization_id, created_at").gte("created_at", depuis30),
    admin.from("sources").select("health, connector").eq("is_active", true),
    admin.from("cron_runs").select("started_at, finished_at, summary, error").order("started_at", { ascending: false }).limit(1).maybeSingle(),
    admin.from("raw_items").select("id", { count: "exact", head: true }).is("processed_at", null).then((r) => r.count ?? 0),
    iaDisponible(),
    admin.from("opportunities").select("id", { count: "exact", head: true }).eq("status", "ouvert"),
    admin.from("opportunities").select("id", { count: "exact", head: true }).gte("created_at", new Date(Date.now() - 7 * J).toISOString()),
    admin.from("app_settings").select("value, updated_at").eq("key", "alertes").maybeSingle(),
  ]);
  const mailOk = !!process.env.SMTP_PASSWORD;
  const derniereAlerte = reglageAlertes?.value as { date?: string; envoyes?: number; signalees?: number; erreurs?: number } | undefined;

  const orgs = (orgsBrut ?? []) as Org[];
  const utilisateurs = comptes?.users ?? [];
  const compte = (n: (string | null)[]) => n.reduce<Record<string, number>>((t, id) => { if (id) t[id] = (t[id] ?? 0) + 1; return t; }, {});
  const nbRefs = compte((refs ?? []).map((r) => r.organization_id));
  const nbPieces = compte((pieces ?? []).map((r) => r.organization_id));
  const nbMatchs = compte((matchs ?? []).map((r) => r.organization_id));
  const avecOrg = new Set((membres ?? []).map((m) => m.user_id));
  const emailDe = new Map(utilisateurs.map((u) => [u.id, u.email ?? ""]));
  const contactDe = (orgId: string) => {
    const m = (membres ?? []).find((x) => x.organization_id === orgId && x.role === "admin") ?? (membres ?? []).find((x) => x.organization_id === orgId);
    return m ? { nom: m.full_name as string | null, email: emailDe.get(m.user_id) ?? "" } : null;
  };

  // Completude du profil (8 criteres) : ce qui sert au score et a l'analyse.
  const completude = (o: Org) => {
    const c = [
      !!o.description && o.description.length > 80, (o.sectors ?? []).length > 0, (o.keywords ?? []).length >= 3,
      (o.countries ?? []).length > 0,
      ...(o.org_type === "consultant"
        ? [!!o.cv_path, (o.education ?? []).length > 0, true]
        : [!!o.logo_url, (nbRefs[o.id] ?? 0) > 0, (nbPieces[o.id] ?? 0) > 0]),
      !!(o.alert_email || o.whatsapp_number),
    ];
    return Math.round((c.filter(Boolean).length / c.length) * 100);
  };
  const pilote = await phasePilote();
  const statut = (o: Org) => {
    const a = calculerAcces(o);
    if (a.exemptee) return { code: "exempt", libelle: "CO ITECH (exemptée)" };
    if (pilote) return { code: "abonne", libelle: "Phase pilote · gratuit" };
    if (a.mode === "complet") {
      const jours = Math.ceil((new Date(a.payeJusqua!).getTime() - Date.now()) / J);
      return jours <= 7 ? { code: "expire-bientot", libelle: `Abonnée · expire dans ${jours} j` } : { code: "abonne", libelle: `Abonnée ${formule(a.planEffectif).nom}` };
    }
    if (o.paid_until) return { code: "impaye", libelle: `Impayé depuis le ${dateFr(o.paid_until)}` };
    if (o.trial_ends_at) return { code: "essai-fini", libelle: "Essai terminé · non payé" };
    return { code: "essai", libelle: "Essai en cours" };
  };

  const lignes = orgs.map((o) => ({ o, s: statut(o), pct: completude(o), contact: contactDe(o.id) }));
  const nb = (code: string) => lignes.filter((l) => l.s.code === code).length;
  const sansOrganisation = utilisateurs.filter((u) => !avecOrg.has(u.id));
  const nouveaux7 = orgs.filter((o) => new Date(o.created_at).getTime() > Date.now() - 7 * J).length;
  const incomplets = lignes.filter((l) => l.pct < 75 && l.s.code !== "exempt");

  const valides = (demandes ?? []).filter((d) => d.status === "valide");
  const debutMois = new Date(); debutMois.setUTCDate(1); debutMois.setUTCHours(0, 0, 0, 0);
  const caMois = valides.filter((d) => d.validated_at && new Date(d.validated_at) >= debutMois).reduce((t, d) => t + Number(d.amount_usd), 0);
  const caTotal = valides.reduce((t, d) => t + Number(d.amount_usd), 0);
  const enAttente = (demandes ?? []).filter((d) => d.status === "en_attente");
  const mrr = lignes.filter((l) => l.s.code === "abonne" || l.s.code === "expire-bientot")
    .reduce((t, l) => t + (formule(l.o.plan).prixMensuelUsd ?? 0), 0);
  const sourcesOk = (sources ?? []).filter((s) => s.connector && s.health === "ok").length;
  const sourcesPanne = (sources ?? []).filter((s) => s.connector && s.health === "en_panne").length;

  const tuiles: { v: string | number; l: string; ton?: "alerte" | "ok" | "info"; lien?: string }[] = [
    { v: orgs.filter((o) => o.org_type !== "consultant").length, l: "organisations", ton: "info" },
    { v: orgs.filter((o) => o.org_type === "consultant" && (o.profil_individuel ?? "consultant") === "consultant").length, l: "consultants indépendants", ton: "info" },
    { v: orgs.filter((o) => o.org_type === "consultant" && o.profil_individuel && o.profil_individuel !== "consultant").length, l: "enseignants, chercheurs, étudiants", ton: "info" },
    { v: nouveaux7, l: "nouvelles cette semaine" },
    { v: utilisateurs.length, l: "comptes utilisateurs" },
    { v: sansOrganisation.length, l: "inscriptions inachevées (à relancer)", ton: sansOrganisation.length ? "alerte" : undefined },
    { v: incomplets.length, l: "profils incomplets (< 75 %)", ton: incomplets.length ? "alerte" : undefined },
    { v: nb("essai"), l: "en essai gratuit" },
    { v: nb("abonne") + nb("expire-bientot"), l: "abonnés actifs", ton: "ok" },
    { v: nb("expire-bientot"), l: "abonnements expirant sous 7 jours", ton: nb("expire-bientot") ? "alerte" : undefined },
    { v: nb("essai-fini") + nb("impaye"), l: "impayés (essai fini ou abonnement échu)", ton: nb("essai-fini") + nb("impaye") ? "alerte" : undefined },
    { v: enAttente.length, l: "paiements à vérifier", ton: enAttente.length ? "alerte" : undefined, lien: "/admin/paiements" },
    { v: usd(caMois), l: "encaissé ce mois-ci", ton: "ok" },
    { v: usd(mrr), l: "revenu mensuel récurrent (abonnés actifs)" },
  ];

  return (
    <CoquilleApp actif="admin">
      <nav className="admin-onglets" aria-label="Administration">
        <Link href="/admin" className="on">Vue d'ensemble</Link>
        <Link href="/admin/paiements">Paiements & IA</Link>
      </nav>
      <h1 style={{ fontSize: "clamp(28px, 3.4vw, 40px)", fontWeight: 800 }}>Pilotage de Libaku AI</h1>
      <p className="discret" style={{ marginTop: 6 }}>Réservé à CO ITECH SOLUTIONS · données en direct · {quand(new Date().toISOString())}</p>

      <div className="pilotage-tuiles">
        {tuiles.map((t) => {
          const contenu = <><strong>{t.v}</strong><span>{t.l}</span></>;
          return t.lien
            ? <Link key={t.l} href={t.lien} className={`pilotage-tuile ${t.ton ?? ""}`}>{contenu}</Link>
            : <div key={t.l} className={`pilotage-tuile ${t.ton ?? ""}`}>{contenu}</div>;
        })}
      </div>

      <section className="carte pilotage-sante">
        <div><span className="discret">Collecte</span><strong>{dernierCron ? (dernierCron.error ? "Erreur au dernier passage" : "OK") : "—"}</strong><small>Dernier passage : {quand(dernierCron?.started_at)}</small></div>
        <div><span className="discret">Sources</span><strong>{sourcesOk} actives</strong><small>{sourcesPanne} en panne</small></div>
        <div><span className="discret">Opportunités ouvertes</span><strong>{nbOpps ?? 0}</strong><small>+{oppsSemaine ?? 0} cette semaine</small></div>
        <div><span className="discret">IA</span><strong className={iaActive ? "" : "texte-alerte"}>{iaActive ? "Active" : "En pause"}</strong><small>{enAttenteIA} pages en attente de lecture</small></div>
        <div><span className="discret">Encaissé depuis le début</span><strong>{usd(caTotal)}</strong><small>{valides.length} paiement{valides.length > 1 ? "s" : ""} validé{valides.length > 1 ? "s" : ""}</small></div>
      </section>

      <section className="carte pilotage-alertes">
        <div>
          <h2 style={{ fontSize: 20, margin: 0 }}>Alertes e-mail aux inscrits</h2>
          <p className="discret" style={{ margin: "4px 0 0", fontSize: 14 }}>
            {mailOk
              ? <>Un seul e-mail par inscrit et par jour (vers 7 h), regroupant toutes ses nouvelles opportunités ; un rappel quotidien (5 au maximum) aux inscriptions inachevées ; vous recevez le bilan quotidien sur c.masimango@libakuai.com.{derniereAlerte?.date ? ` Dernier envoi : ${quand(reglageAlertes?.updated_at)} · ${derniereAlerte.envoyes ?? 0} e-mail(s), ${derniereAlerte.signalees ?? 0} opportunité(s)${derniereAlerte.erreurs ? `, ${derniereAlerte.erreurs} échec(s)` : ""}.` : " Aucun envoi pour l'instant."}</>
              : <>Pas encore actif : ajoutez la variable <b>SMTP_PASSWORD</b> (mot de passe de noreply@libakuai.com) dans hPanel, puis redéployez.</>}
          </p>
        </div>
        {mailOk && (
          <form action={envoyerAlertesMaintenant}>
            <button className="btn btn-foret">Envoyer maintenant</button>
          </form>
        )}
      </section>

      <section className="carte pilotage-espace">
        <h2 style={{ fontSize: 20, margin: 0 }}>Espace Supabase utilisé</h2>
        <p className="discret" style={{ margin: "4px 0 16px", fontSize: 14 }}>Plan gratuit. Au-delà de 80 %, passer au plan Pro (25 $/mois : 8 Go de base, 100 Go de fichiers, sauvegardes quotidiennes).</p>
        {[
          { nom: "Base de données", utilise: espace.base, max: 500 * 1024 * 1024, detail: "annonces, profils, correspondances" },
          { nom: "Fichiers", utilise: espace.fichiers, max: 1024 * 1024 * 1024, detail: `${espace.nb_cv} CV et ${espace.nb_fichiers - espace.nb_cv} autre${espace.nb_fichiers - espace.nb_cv > 1 ? "s" : ""} fichier${espace.nb_fichiers - espace.nb_cv > 1 ? "s" : ""} (logos)` },
        ].map((j) => {
          const pct = Math.min(100, (j.utilise / j.max) * 100);
          const ton = pct >= 80 ? "alerte" : pct >= 60 ? "vigilance" : "ok";
          return (
            <div key={j.nom} className="espace-jauge">
              <div className="espace-tete"><b>{j.nom}</b><span>{taille(j.utilise)} sur {taille(j.max)} · {pct < 1 ? pct.toFixed(1) : Math.round(pct)} %</span></div>
              <div className="espace-barre"><i className={ton} style={{ width: `${Math.max(pct, 0.8)}%` }} /></div>
              <small className="discret">{j.detail}</small>
            </div>
          );
        })}
      </section>

      {RUBRIQUES.map((r) => {
        const liste = lignes.filter(({ o }) => r.garde(o));
        return (
          <section key={r.cle} className="pilotage-rubrique">
            <h2 style={{ fontSize: 22, marginTop: 36 }}>{r.icone} {r.titre} <span className="pilotage-compte">{liste.length}</span></h2>
            {liste.length === 0 ? (
              <p className="discret" style={{ margin: "6px 0 0" }}>Aucun inscrit pour l'instant.</p>
            ) : (
              <table className="tableau-simple">
                <thead><tr><th>{r.colonne}</th><th>Contact</th><th>Inscrit le</th><th>Profil</th><th>Opport. 30 j</th><th>Statut</th></tr></thead>
                <tbody>
                  {liste.map(({ o, s, pct, contact }) => (
                    <tr key={o.id}>
                      <td><b>{o.name}</b><br /><span className="discret" style={{ fontSize: 12.5 }}>{r.cle === "organisation" ? (o.org_type ?? "type ?") : (o.headline ?? nomProfilIndividuel(o.profil_individuel))} · {(o.countries ?? []).join(", ") || "pays ?"}</span></td>
                      <td>{contact?.nom ?? "—"}<br /><span className="discret" style={{ fontSize: 12.5 }}>{contact?.email}{o.whatsapp_number ? ` · ${o.whatsapp_number}` : ""}</span></td>
                      <td>{dateFr(o.created_at)}</td>
                      <td>
                        <div className="pilotage-jauge" aria-label={`Profil complet à ${pct} %`}><span style={{ width: `${pct}%` }} className={pct < 75 ? "faible" : ""} /></div>
                        <span style={{ fontSize: 12.5 }}>{pct} % · {o.org_type === "consultant" ? (o.cv_path ? "CV déposé" : "sans CV") : `${nbRefs[o.id] ?? 0} réf. · ${nbPieces[o.id] ?? 0} pièces`}</span>
                      </td>
                      <td>{nbMatchs[o.id] ?? 0}</td>
                      <td><span className={`pilotage-statut st-${s.code}`}>{s.libelle}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        );
      })}

      {sansOrganisation.length > 0 && (
        <>
          <h2 style={{ fontSize: 22, marginTop: 36 }}>Inscriptions inachevées ({sansOrganisation.length})</h2>
          <p className="discret" style={{ marginTop: 4 }}>Comptes créés, mais le profil n'a pas été terminé (CV non déposé, formulaire abandonné) : à relancer par e-mail ou WhatsApp.</p>
          <table className="tableau-simple">
            <thead><tr><th>Nom</th><th>Profil choisi</th><th>E-mail</th><th>Créé le</th><th>Rappels envoyés</th><th>Ce qui l'a arrêté</th></tr></thead>
            <tbody>
              {sansOrganisation.map((u) => {
                const p = u.user_metadata?.profil_type as string | undefined;
                return (
                  <tr key={u.id}>
                    <td><b>{(u.user_metadata?.full_name as string | undefined) ?? "—"}</b>{u.user_metadata?.org_name ? <><br /><span className="discret" style={{ fontSize: 12.5 }}>{String(u.user_metadata.org_name)}</span></> : null}</td>
                    <td>{p === "consultant" ? "💼 Consultant" : p === "academique" ? "🎓 Enseignant / chercheur / étudiant" : p === "organisation" ? "🏢 Organisation" : "—"}</td>
                    <td><a href={`mailto:${u.email}?subject=${encodeURIComponent("Finalisez votre profil Libaku AI")}`}>{u.email}</a></td>
                    <td>{quand(u.created_at)}</td>
                    <td>{((u.app_metadata?.relances as { n?: number } | undefined)?.n ?? 0)} / 5</td>
                    <td>{(() => { const b = u.app_metadata?.blocage as { raison?: string } | undefined; return b?.raison ? <b>{(RAISONS as Record<string, string>)[b.raison] ?? b.raison}</b> : <span className="discret">pas encore répondu</span>; })()}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </>
      )}
    </CoquilleApp>
  );
}

function taille(octets: number) {
  if (octets >= 1024 ** 3) return `${(octets / 1024 ** 3).toFixed(1)} Go`;
  if (octets >= 1024 ** 2) return `${Math.round(octets / 1024 ** 2)} Mo`;
  return `${Math.max(1, Math.round(octets / 1024))} Ko`;
}

type OrgRubrique = { org_type: string | null; profil_individuel?: string | null };
const RUBRIQUES: { cle: string; titre: string; icone: string; colonne: string; garde: (o: OrgRubrique) => boolean }[] = [
  { cle: "organisation", titre: "Organisations", icone: "🏢", colonne: "Organisation", garde: (o) => o.org_type !== "consultant" },
  { cle: "consultant", titre: "Consultants indépendants", icone: "💼", colonne: "Consultant",
    garde: (o) => o.org_type === "consultant" && (o.profil_individuel ?? "consultant") === "consultant" },
  { cle: "academique", titre: "Enseignants, chercheurs et étudiants", icone: "🎓", colonne: "Personne",
    garde: (o) => o.org_type === "consultant" && (o.profil_individuel === "enseignant_chercheur" || o.profil_individuel === "etudiant") },
];
