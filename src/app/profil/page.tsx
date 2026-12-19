import Link from "next/link";
import { INTERETS, PROFILS_INDIVIDUELS, nomProfilIndividuel } from "@/lib/individus";
import { accesOrganisation } from "@/lib/acces";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ajouterInfoLegale, ajouterReference, mettreAJourProfil, supprimerReference } from "../actions";
import { CoquilleApp } from "@/components/CoquilleApp";
import { SelecteurPays } from "@/components/SelecteurPays";
import { LANGUES_DOCUMENTS } from "@/lib/candidature";
import { LogoOrganisation } from "@/components/LogoOrganisation";
import { organisationActive } from "@/lib/organisation";
import { debutDuMois, formule } from "@/lib/formules";
import { LIBELLES_PIECES, piecesPour } from "@/lib/pieces";
import { RemplacerCV } from "@/components/RemplacerCV";

const TYPES_LEGAUX = LIBELLES_PIECES;

const joindre = (v: string[] | null) => (v ?? []).join(", ");

export default async function Profil({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; erreur?: string }>;
}) {
  const { ok, erreur } = await searchParams;
  const supabase = await createClient();

  const { active } = await organisationActive();
  if (!active) redirect("/demarrage");
  const membre = { organization_id: active.organization_id, role: active.role };

  const { data: org } = await supabase
    .from("organizations")
    .select("*")
    .eq("id", membre.organization_id)
    .single();
  const { data: references } = await supabase
    .from("org_experiences")
    .select("*")
    .eq("organization_id", membre.organization_id)
    .order("year_end", { ascending: false, nullsFirst: false });
  const ROLES: Record<string, string> = { titulaire: "Titulaire", consortium: "En consortium", sous_traitant: "Sous-traitant" };
  const { data: legal } = await supabase
    .from("legal_info")
    .select("*")
    .eq("organization_id", membre.organization_id)
    .order("expires_at", { ascending: true, nullsFirst: false });

  const estAdmin = membre.role === "admin";
  const acces = await accesOrganisation(supabase, membre.organization_id);
  const f = formule(acces.planEffectif);
  const [{ count: nbAnalyses }, { count: nbRedactions }] = await Promise.all([
    supabase.from("usage_events").select("id", { count: "exact", head: true }).eq("organization_id", membre.organization_id).eq("kind", "analyse").gte("created_at", debutDuMois()),
    supabase.from("usage_events").select("id", { count: "exact", head: true }).eq("organization_id", membre.organization_id).eq("kind", "redaction").gte("created_at", debutDuMois()),
  ]);
  const estConsultant = org?.org_type === "consultant";
  const lienCV = estConsultant && org?.cv_path ? `/profil/cv?org=${org.id}` : null;
  const compteur = (n: number | null, q: number | null) => (q === null ? `${n ?? 0} (illimité)` : `${n ?? 0} / ${q}`);

  const C = (p: { id: string; label: string; children: React.ReactNode; aide?: string }) => (
    <div className="champ"><label htmlFor={p.id}>{p.label}</label>{p.children}{p.aide && <small>{p.aide}</small>}</div>
  );
  const joursAvant = (d: string | null) => (d ? Math.ceil((new Date(d).getTime() - Date.now()) / 86_400_000) : null);

  return (
    <CoquilleApp actif="profil">
      <header className="entete-page">
        <div>
          <p className="discret" style={{ margin: 0 }}>{estConsultant ? nomProfilIndividuel(org?.profil_individuel) : org?.name}</p>
          <h1>{estConsultant ? (org?.name ?? "Mon profil") : "Profil de l'organisation"}</h1>
        </div>
      </header>
      {ok && <p className="puce" style={{ marginTop: 16 }}>Enregistré.</p>}
      {erreur && <p className="erreur">{erreur}</p>}
      {!estAdmin && <p className="discret">Seul un administrateur peut modifier ce profil.</p>}

      <section className="carte abonnement" id="abonnement" style={{ marginTop: 28 }}>
        <div>
          <span className="discret">Formule</span>
          <strong>{acces.pilote ? "Phase pilote — gratuit" : f.nom}</strong>
          {acces.pilote && <small>Tout Libaku vous est offert pendant le pilote.</small>}
        </div>
        <div><span className="discret">Analyses ce mois-ci</span><strong>{compteur(nbAnalyses, f.quotas.analyse)}</strong></div>
        <div><span className="discret">Premiers jets ce mois-ci</span><strong>{compteur(nbRedactions, f.quotas.redaction)}</strong></div>
        <Link href="/tarifs" className="btn btn-blanc">Voir les formules</Link>
      </section>

{estConsultant ? (
      <form action={mettreAJourProfil} className="carte" style={{ marginTop: 28, display: "flex", flexDirection: "column", gap: 18 }}>
        <input type="hidden" name="id" value={org?.id} />
        <input type="hidden" name="individuel" value="1" />
        <h2 style={{ fontSize: 22 }}>Mes informations</h2>
        <div className="grille-champs">
          <C id="nom" label="Nom complet"><input id="nom" name="nom" defaultValue={org?.name ?? ""} required autoComplete="name" /></C>
          <C id="titre" label="Titre professionnel" aide="Ex. Consultant en suivi-évaluation, Doctorant en santé publique."><input id="titre" name="titre" defaultValue={org?.headline ?? ""} maxLength={140} /></C>
          <C id="ville" label="Ville"><input id="ville" name="ville" defaultValue={org?.city ?? ""} /></C>
          <C id="annees" label="Années d'expérience"><input id="annees" name="annees" type="number" min={0} max={60} defaultValue={org?.years_experience ?? ""} /></C>
          <C id="langues" label="Langues" aide="Séparées par des virgules."><input id="langues" name="langues" defaultValue={joindre(org?.languages)} /></C>
          <C id="langue_docs" label="Langue de mes documents" aide="CV adapté, lettre et offres générés par Libaku.">
            <select id="langue_docs" name="langue_docs" defaultValue={org?.language ?? "auto"}>
              {LANGUES_DOCUMENTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </C>
        </div>
        <div className="champ">
          <label>Pays où je veux des missions</label>
          <p className="discret" style={{ margin: "0 0 6px", fontSize: 13 }}>Les missions dans d'autres pays ne vous seront plus proposées (sauf celles à distance). Laissez vide pour tous les pays. Les bourses et appels de recherche ne sont pas filtrés par pays.</p>
          <SelecteurPays name="pays" initial={org?.countries ?? []} />
        </div>
        <C id="description" label="Résumé de mon parcours"><textarea id="description" name="description" rows={5} maxLength={1500} defaultValue={org?.description ?? ""} /></C>

        <h2 style={{ fontSize: 22, marginTop: 12 }}>Ce que je recherche</h2>
        <div className="grille-champs">
          <C id="profil_individuel" label="Je suis">
            <select id="profil_individuel" name="profil_individuel" defaultValue={org?.profil_individuel ?? "consultant"}>
              {PROFILS_INDIVIDUELS.map((p) => <option key={p.code} value={p.code}>{p.nom}</option>)}
            </select>
          </C>
          <fieldset className="champ" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend style={{ fontWeight: 600, fontSize: 14, marginBottom: 8 }}>Je souhaite recevoir</legend>
            <input type="hidden" name="interets_envoyes" value="1" />
            {INTERETS.map((i) => (
              <label key={i.code} style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 15, marginBottom: 6 }}>
                <input type="checkbox" name="interets" value={i.code} defaultChecked={((org?.interets ?? []).length ? org?.interets : ["missions"]).includes(i.code)} style={{ width: "auto", minHeight: 0 }} />
                {i.nom}
              </label>
            ))}
          </fieldset>
        </div>
        <C id="secteurs" label="Domaines" aide="Séparés par des virgules."><input id="secteurs" name="secteurs" defaultValue={joindre(org?.sectors)} /></C>
        <C id="mots_cles" label="Compétences et mots-clés" aide="Ce sont eux qui font monter le score des opportunités."><input id="mots_cles" name="mots_cles" defaultValue={joindre(org?.keywords)} /></C>

        <h2 style={{ fontSize: 22, marginTop: 12 }}>Alerte du matin</h2>
        <div className="grille-champs">
          <C id="email_alerte" label="E-mail"><input id="email_alerte" name="email_alerte" type="email" defaultValue={org?.alert_email ?? ""} /></C>
          <C id="whatsapp" label="WhatsApp"><input id="whatsapp" name="whatsapp" defaultValue={org?.whatsapp_number ?? ""} placeholder="+243…" /></C>
        </div>
        <button className="btn btn-foret" disabled={!estAdmin} style={{ alignSelf: "flex-start" }}>Enregistrer</button>
      </form>
      ) : (
      <form action={mettreAJourProfil} className="carte" style={{ marginTop: 28, display: "flex", flexDirection: "column", gap: 18 }}>
        <input type="hidden" name="id" value={org?.id} />
        <h2 style={{ fontSize: 22 }}>Identité</h2>
        <div className="champ">
          <span style={{ fontWeight: 600, fontSize: 14 }}>Logo</span>
          <LogoOrganisation orgId={membre.organization_id} url={org?.logo_url ?? null} modifiable={estAdmin} />
        </div>
        <div className="grille-champs">
          <C id="nom" label="Nom"><input id="nom" name="nom" defaultValue={org?.name ?? ""} required /></C>
          <C id="type" label="Type">
            <select id="type" name="type" defaultValue={org?.org_type ?? "entreprise"}>
              <option value="entreprise">Entreprise / PME</option>
              <option value="cabinet">Cabinet de conseil</option>
              <option value="ong">ONG / ASBL</option>
              <option value="startup">Startup</option>
              <option value="universite">Université / centre de recherche</option>
                          </select>
          </C>
          <C id="statut_juridique" label="Statut juridique"><input id="statut_juridique" name="statut_juridique" defaultValue={org?.legal_status ?? ""} placeholder="SARL, SA, ASBL…" /></C>
          <C id="annee_creation" label="Année de création"><input id="annee_creation" name="annee_creation" type="number" defaultValue={org?.created_year ?? ""} /></C>
          <C id="province" label="Province du siège"><input id="province" name="province" defaultValue={org?.province ?? ""} /></C>
          <C id="ville" label="Ville"><input id="ville" name="ville" defaultValue={org?.city ?? ""} /></C>
          <C id="site_web" label="Site web"><input id="site_web" name="site_web" defaultValue={org?.website ?? ""} /></C>
        </div>
        <C id="description" label="Présentation"><textarea id="description" name="description" rows={6} maxLength={1500} defaultValue={org?.description ?? ""} /></C>

        <h2 style={{ fontSize: 22, marginTop: 12 }}>Ce que vous cherchez</h2>
        <C id="secteurs" label="Secteurs" aide="Séparés par des virgules."><input id="secteurs" name="secteurs" defaultValue={joindre(org?.sectors)} /></C>
        <C id="mots_cles" label="Mots-clés" aide="Les mots qui décrivent vos services : ce sont eux qui font monter le score."><input id="mots_cles" name="mots_cles" defaultValue={joindre(org?.keywords)} /></C>
        <div className="champ">
          <label>Pays où vous intervenez</label>
          <p className="discret" style={{ margin: "0 0 6px", fontSize: 13 }}>Laissez vide pour recevoir les opportunités de tous les pays.</p>
          <SelecteurPays name="pays" initial={org?.countries ?? []} />
        </div>
        <div className="grille-champs">

          <C id="budget_annuel" label="Budget annuel (USD)"><input id="budget_annuel" name="budget_annuel" type="number" defaultValue={org?.annual_budget_usd ?? ""} /></C>
          <C id="montant_min" label="Montant minimum visé (USD)"><input id="montant_min" name="montant_min" type="number" defaultValue={org?.amount_min_usd ?? ""} /></C>
          <C id="montant_max" label="Montant maximum visé (USD)"><input id="montant_max" name="montant_max" type="number" defaultValue={org?.amount_max_usd ?? ""} /></C>
          <C id="stade" label="Stade (startups)">
            <select id="stade" name="stade" defaultValue={org?.startup_stage ?? ""}>
              <option value="">Non concerné</option>
              <option value="idee">Idée</option>
              <option value="prototype">Prototype</option>
              <option value="premiers_revenus">Premiers revenus</option>
              <option value="croissance">Croissance</option>
            </select>
          </C>
          <C id="technologies" label="Technologies"><input id="technologies" name="technologies" defaultValue={joindre(org?.technologies)} placeholder="IA, fintech, edtech" /></C>
        </div>

        <h2 style={{ fontSize: 22, marginTop: 12 }}>Alerte du matin</h2>
        <div className="grille-champs">
          <C id="email_alerte" label="E-mail"><input id="email_alerte" name="email_alerte" type="email" defaultValue={org?.alert_email ?? ""} /></C>
          <C id="whatsapp" label="WhatsApp"><input id="whatsapp" name="whatsapp" defaultValue={org?.whatsapp_number ?? ""} placeholder="+243…" /></C>
        </div>
        <button className="btn btn-foret" disabled={!estAdmin} style={{ alignSelf: "flex-start" }}>Enregistrer</button>
      </form>
      )}

      {estConsultant && (
        <section id="cv" className="carte" style={{ marginTop: 48, display: "flex", flexDirection: "column", gap: 14 }}>
          <h2 style={{ fontSize: 26 }}>Mon CV</h2>
          <p style={{ margin: 0, color: "var(--texte-2)" }}>
            {org?.headline ?? "Titre professionnel non renseigné"}{org?.years_experience ? ` · ${org.years_experience} ans d'expérience` : ""}
            {(org?.languages ?? []).length ? ` · ${(org?.languages ?? []).join(", ")}` : ""}
          </p>
          {(org?.education ?? []).length > 0 && (
            <ul style={{ margin: 0, paddingLeft: 18, color: "var(--texte-2)", fontSize: 14.5 }}>{(org?.education ?? []).map((e: string) => <li key={e}>{e}</li>)}</ul>
          )}
          <p className="discret" style={{ margin: 0 }}>
            {org?.cv_updated_at ? `CV lu le ${new Date(org.cv_updated_at).toLocaleDateString("fr-FR")} : il sert à choisir les opportunités qui vous sont proposées.` : "Aucun CV enregistré."}
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            {lienCV && <a href={lienCV} target="_blank" rel="noopener noreferrer" className="btn btn-blanc">Voir mon CV</a>}
            {estAdmin && <RemplacerCV orgId={membre.organization_id} present={!!org?.cv_updated_at} />}
          </div>
        </section>
      )}

      {!estConsultant && (
        <>
      <section id="references" style={{ marginTop: 48 }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <h2 style={{ fontSize: 30 }}>Références et expériences réalisées</h2>
          <Link href="/profil/references" className="btn btn-foret">Fiche de références (PDF)</Link>
        </div>
        <p className="discret" style={{ maxWidth: 680, fontSize: 15 }}>
          Vos missions et marchés déjà exécutés. Libaku les compare à chaque annonce : une référence
          similaire augmente le score et renforce l'analyse d'éligibilité (expérience exigée par la plupart des appels).
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 20 }}>
          {(references ?? []).length === 0 && <p className="discret">Aucune référence enregistrée pour l'instant.</p>}
          {(references ?? []).map((r) => (
            <div key={r.id} className="reference">
              <div style={{ minWidth: 0 }}>
                <b>{r.title}</b>
                <span className="discret" style={{ display: "block", fontSize: 14 }}>
                  {[r.client, r.funder && `financement ${r.funder}`, r.country, [r.year_start, r.year_end].filter(Boolean).join("–"), r.amount_usd && `${Number(r.amount_usd).toLocaleString("fr-FR")} USD`, r.role && ROLES[r.role]].filter(Boolean).join(" · ")}
                </span>
                {r.description && <p style={{ margin: "6px 0 0", fontSize: 14, color: "var(--texte-2)" }}>{r.description}</p>}
              </div>
              {estAdmin && (
                <form action={supprimerReference}>
                  <input type="hidden" name="id" value={r.id} />
                  <button className="btn btn-blanc" style={{ minHeight: 40, fontSize: 13 }}>Retirer</button>
                </form>
              )}
            </div>
          ))}
        </div>
        {estAdmin && (
          <form action={ajouterReference} className="carte" style={{ marginTop: 20, display: "flex", flexDirection: "column", gap: 18 }}>
            <h3 style={{ fontSize: 20 }}>Ajouter une référence</h3>
            <input type="hidden" name="organization_id" value={membre.organization_id} />
            <C id="ref-titre" label="Intitulé de la mission ou du marché"><input id="ref-titre" name="titre" required maxLength={200} placeholder="Ex. Mise en place d'un système de suivi-évaluation" /></C>
            <div className="grille-champs">
              <C id="ref-client" label="Client / maître d'ouvrage"><input id="ref-client" name="client" placeholder="Ex. Ministère de la Santé" /></C>
              <C id="ref-bailleur" label="Bailleur de fonds"><input id="ref-bailleur" name="bailleur" placeholder="Ex. Banque mondiale, UNICEF" /></C>
              <C id="ref-pays" label="Pays"><input id="ref-pays" name="pays" defaultValue="CD" /></C>
              <C id="ref-role" label="Rôle">
                <select id="ref-role" name="role" defaultValue="titulaire">
                  <option value="titulaire">Titulaire</option>
                  <option value="consortium">En consortium</option>
                  <option value="sous_traitant">Sous-traitant</option>
                </select>
              </C>
              <C id="ref-debut" label="Année de début"><input id="ref-debut" name="debut" inputMode="numeric" maxLength={4} /></C>
              <C id="ref-fin" label="Année de fin"><input id="ref-fin" name="fin" inputMode="numeric" maxLength={4} /></C>
              <C id="ref-montant" label="Montant (USD)"><input id="ref-montant" name="montant" inputMode="numeric" /></C>
            </div>
            <C id="ref-desc" label="Description et résultats"><textarea id="ref-desc" name="description" rows={3} maxLength={800} placeholder="Ce qui a été livré, chiffres clés, résultats obtenus" /></C>
            <button className="btn btn-foret" style={{ alignSelf: "flex-start" }}>Ajouter la référence</button>
          </form>
        )}
      </section>

      <section id="registre" style={{ marginTop: 48 }}>
        <h2 style={{ fontSize: 30 }}>Registre des documents légaux</h2>
        <p className="discret" style={{ maxWidth: 640, fontSize: 15 }}>
          Aucun fichier n'est stocké : seulement les numéros et les dates. Libaku AI vous prévient
          30 jours avant chaque expiration.
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 20 }}>
          {(legal ?? []).length === 0 && <p className="discret">Aucune pièce enregistrée pour l'instant.</p>}
          {(legal ?? []).map((l) => {
            const j = joursAvant(l.expires_at);
            const alerte = j !== null && j <= 30;
            return (
              <div key={l.id} className={alerte ? "piece manque" : "piece"} style={{ background: alerte ? undefined : "var(--blanc)", border: "1px solid var(--bord)" }}>
                <span>
                  <strong>{TYPES_LEGAUX[l.doc_type] ?? l.doc_type}</strong>{l.label ? ` — ${l.label}` : ""}
                  <span className="discret" style={{ display: "block" }}>N° {l.number ?? "—"}{l.issuer ? ` · ${l.issuer}` : ""}</span>
                </span>
                <b>
                  {l.expires_at
                    ? j! < 0 ? "Expiré" : alerte ? `Expire dans ${j} jours` : `Valide jusqu'au ${new Date(l.expires_at).toLocaleDateString("fr-FR")}`
                    : "Sans date d'expiration"}
                </b>
              </div>
            );
          })}
        </div>

        {estAdmin && (
          <form action={ajouterInfoLegale} className="carte" style={{ marginTop: 20, display: "flex", flexDirection: "column", gap: 18 }}>
            <h3 style={{ fontSize: 20 }}>Ajouter une pièce</h3>
            <input type="hidden" name="organization_id" value={membre.organization_id} />
            <div className="grille-champs">
              <C id="doc_type" label="Pièce">
                <select id="doc_type" name="doc_type" defaultValue="rccm">
                  {piecesPour(org?.org_type).map((p) => (<option key={p.type} value={p.type}>{p.nom}</option>))}
                </select>
              </C>
              <C id="label" label="Intitulé (facultatif)"><input id="label" name="label" /></C>
              <C id="number" label="Numéro"><input id="number" name="number" /></C>
              <C id="issuer" label="Organisme"><input id="issuer" name="issuer" /></C>
              <C id="issued_at" label="Date de délivrance"><input id="issued_at" name="issued_at" type="date" /></C>
              <C id="expires_at" label="Date d'expiration"><input id="expires_at" name="expires_at" type="date" /></C>
            </div>
            <button className="btn btn-foret" style={{ alignSelf: "flex-start" }}>Ajouter</button>
          </form>
        )}
      </section>
        </>
      )}
    </CoquilleApp>
  );
}
