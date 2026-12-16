// Pieces legales demandees selon le type d'organisation (numeros et dates seulement, jamais de fichier).
// Entreprises : RCCM et ID Nat. ONG / ASBL : pas de RCCM ni d'ID Nat, mais personnalite juridique
// et autorisation de fonctionnement. Universites : acte de creation. Consultants : aucune piece.

export type DefPiece = { type: string; nom: string; aide: string; exemple: string; expire: boolean };

export const PIECES_TOUTES: DefPiece[] = [
  { type: "rccm", nom: "RCCM", aide: "Registre du commerce et du crédit mobilier", exemple: "CD/KIN/RCCM/23-B-01234", expire: false },
  { type: "id_nat", nom: "Identification nationale", aide: "Numéro d'identification nationale (ID Nat)", exemple: "01-1234-N12345K", expire: false },
  { type: "personnalite_juridique", nom: "Personnalité juridique", aide: "Arrêté ministériel accordant la personnalité juridique (ASBL / ONG)", exemple: "Arrêté n° 123/CAB/MIN/J&DH/2020", expire: false },
  { type: "autorisation_fonctionnement", nom: "Autorisation de fonctionnement", aide: "Autorisation provisoire de fonctionnement (ASBL / ONG)", exemple: "N° de l'autorisation", expire: true },
  { type: "acte_creation", nom: "Acte de création", aide: "Arrêté, décret ou agrément de création de l'établissement", exemple: "N° de l'acte", expire: false },
];

const PAR_TYPE: Record<string, string[]> = {
  entreprise: ["rccm", "id_nat"],
  cabinet: ["rccm", "id_nat"],
  startup: ["rccm", "id_nat"],
  ong: ["personnalite_juridique", "autorisation_fonctionnement"],
  universite: ["acte_creation"],
  consultant: [],
};

export const piecesPour = (typeOrg: string | null | undefined) =>
  PIECES_TOUTES.filter((p) => (PAR_TYPE[typeOrg ?? ""] ?? ["rccm", "id_nat"]).includes(p.type));

export const TYPES_PIECES_AUTORISES = PIECES_TOUTES.map((p) => p.type);

// Libelles pour l'affichage (anciens types compris).
export const LIBELLES_PIECES: Record<string, string> = {
  ...Object.fromEntries(PIECES_TOUTES.map((p) => [p.type, p.nom])),
  nif: "NIF", cnss: "CNSS", inpp: "INPP", onem: "ONEM", arsp: "ARSP (sous-traitance)",
  attestation_fiscale: "Attestation fiscale", agrement: "Agrément", licence: "Licence", certification: "Certification", autre: "Autre",
};
