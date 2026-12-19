// Pays proposes dans les profils (codes ISO 3166-1 alpha-2), noms affiches en francais.
export const PAYS_AFRIQUE = ["CD", "CG", "CM", "GA", "CF", "TD", "GQ", "AO", "BI", "RW", "UG", "KE", "TZ", "ZM", "ZW", "MW", "MZ", "MG", "ZA", "NA", "BW",
  "SN", "CI", "ML", "BF", "NE", "GN", "BJ", "TG", "GH", "NG", "LR", "SL", "GM", "GW", "CV", "MR", "MA", "DZ", "TN", "LY", "EG", "SD", "SS", "ET", "ER", "DJ",
  "SO", "KM", "MU", "SC", "ST", "LS", "SZ"];
export const PAYS_MONDE = ["FR", "BE", "CH", "LU", "CA", "US", "GB", "DE", "NL", "IT", "ES", "PT", "SE", "NO", "DK", "FI", "IE", "AT", "HT", "LB", "JO",
  "AE", "QA", "SA", "TR", "IN", "PK", "BD", "PH", "ID", "VN", "KH", "MM", "AF", "IQ", "SY", "YE", "UA", "BR", "CO", "PE", "MX", "AU", "JP", "CN"];

let noms: Intl.DisplayNames | null = null;
export function nomPays(code: string) {
  try {
    noms ??= new Intl.DisplayNames(["fr"], { type: "region" });
    return code === "CD" ? "RD Congo" : code === "CG" ? "Congo-Brazzaville" : noms.of(code) ?? code;
  } catch {
    return code;
  }
}
