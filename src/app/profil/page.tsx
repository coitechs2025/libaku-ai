import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ajouterInfoLegale, mettreAJourProfil } from "../actions";

const TYPES_LEGAUX: Record<string, string> = {
  rccm: "RCCM",
  id_nat: "Identification nationale (ID Nat)",
  nif: "Numéro impôt (NIF)",
  cnss: "CNSS",
  attestation_fiscale: "Attestation fiscale",
  agrement: "Agrément",
  licence: "Licence",
  certification: "Certification",
  autre: "Autre",
};

const joindre = (v: string[] | null) => (v ?? []).join(", ");

export default async function Profil({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; erreur?: string }>;
}) {
  const { ok, erreur } = await searchParams;
  const supabase = await createClient();

  const { data: membre } = await supabase
    .from("members")
    .select("organization_id, role")
    .limit(1)
    .maybeSingle();
  if (!membre) redirect("/demarrage");

  const { data: org } = await supabase
    .from("organizations")
    .select("*")
    .eq("id", membre.organization_id)
    .single();
  const { data: legal } = await supabase
    .from("legal_info")
    .select("*")
    .eq("organization_id", membre.organization_id)
    .order("expires_at", { ascending: true, nullsFirst: false });

  const estAdmin = membre.role === "admin";

  return (
    <main className="conteneur" style={{ maxWidth: 720 }}>
      <h1>Profil de l'entreprise</h1>
      {ok && <p className="discret">Enregistré.</p>}
      {erreur && <p className="erreur">{erreur}</p>}
      {!estAdmin && <p className="discret">Seul un administrateur peut modifier ce profil.</p>}

      <form action={mettreAJourProfil} className="carte">
        <input type="hidden" name="id" value={org?.id} />
        <label>Nom</label>
        <input name="nom" defaultValue={org?.name ?? ""} required />
        <label>Type</label>
        <select name="type" defaultValue={org?.org_type ?? "entreprise"}>
          <option value="entreprise">Entreprise / PME</option>
          <option value="cabinet">Cabinet de conseil</option>
          <option value="ong">ONG / ASBL</option>
          <option value="startup">Startup</option>
          <option value="universite">Université / centre de recherche</option>
        </select>
        <label>Statut juridique</label>
        <input name="statut_juridique" defaultValue={org?.legal_status ?? ""} placeholder="SARL, SA, ASBL..." />
        <label>Année de création</label>
        <input name="annee_creation" type="number" defaultValue={org?.created_year ?? ""} />
        <label>Budget ou chiffre d'affaires annuel (USD)</label>
        <input name="budget_annuel" type="number" defaultValue={org?.annual_budget_usd ?? ""} />
        <label>Secteurs</label>
        <input name="secteurs" defaultValue={joindre(org?.sectors)} />
        <label>Mots-clés</label>
        <input name="mots_cles" defaultValue={joindre(org?.keywords)} />
        <label>Pays (codes)</label>
        <input name="pays" defaultValue={joindre(org?.countries)} />
        <label>Montant minimum visé (USD)</label>
        <input name="montant_min" type="number" defaultValue={org?.amount_min_usd ?? ""} />
        <label>Montant maximum visé (USD)</label>
        <input name="montant_max" type="number" defaultValue={org?.amount_max_usd ?? ""} />
        <label>Stade (startups)</label>
        <select name="stade" defaultValue={org?.startup_stage ?? ""}>
          <option value="">Non concerné</option>
          <option value="idee">Idée</option>
          <option value="prototype">Prototype</option>
          <option value="premiers_revenus">Premiers revenus</option>
          <option value="croissance">Croissance</option>
        </select>
        <label>Technologies</label>
        <input name="technologies" defaultValue={joindre(org?.technologies)} placeholder="IA, fintech, edtech" />
        <label>Email d'alerte</label>
        <input name="email_alerte" type="email" defaultValue={org?.alert_email ?? ""} />
        <label>WhatsApp</label>
        <input name="whatsapp" defaultValue={org?.whatsapp_number ?? ""} />
        <p />
        <button className="bouton" disabled={!estAdmin}>Enregistrer</button>
      </form>

      <h2>Registre des informations légales</h2>
      <p className="discret">
        Aucun fichier n'est stocké : seulement les numéros et les dates. Libaku AI vous prévient
        30 jours avant chaque expiration.
      </p>
      {(legal ?? []).map((l) => (
        <div key={l.id} className="carte">
          <strong>{TYPES_LEGAUX[l.doc_type] ?? l.doc_type}</strong> {l.label ? `- ${l.label}` : ""}
          <div className="discret">
            N° {l.number ?? "—"} {l.issuer ? `· ${l.issuer}` : ""}
            {l.expires_at ? ` · expire le ${new Date(l.expires_at).toLocaleDateString("fr-FR")}` : ""}
          </div>
        </div>
      ))}
      {estAdmin && (
        <form action={ajouterInfoLegale} className="carte">
          <input type="hidden" name="organization_id" value={membre.organization_id} />
          <label>Pièce</label>
          <select name="doc_type" defaultValue="rccm">
            {Object.entries(TYPES_LEGAUX).map(([v, n]) => (
              <option key={v} value={v}>{n}</option>
            ))}
          </select>
          <label>Intitulé (facultatif)</label>
          <input name="label" />
          <label>Numéro</label>
          <input name="number" />
          <label>Organisme</label>
          <input name="issuer" />
          <label>Date de délivrance</label>
          <input name="issued_at" type="date" />
          <label>Date d'expiration</label>
          <input name="expires_at" type="date" />
          <p />
          <button className="bouton">Ajouter</button>
        </form>
      )}
    </main>
  );
}
