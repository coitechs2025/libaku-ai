// Acces serveur a Supabase avec la cle service_role (contourne la RLS).
// Ne jamais utiliser ce fichier dans l'application web.
import { createClient } from "@supabase/supabase-js";
import { existsSync } from "node:fs";

// Le cron Hostinger ne recoit pas les variables du site : on charge le .env
// de l'application s'il existe (sans ecraser ce qui est deja defini).
for (const f of [".env", ".env.local", ".env.production"]) {
  if (existsSync(f)) {
    try { process.loadEnvFile(f); } catch {}
  }
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !key) {
  // Pas de process.exit : ce module est aussi charge par le serveur web (/api/cron).
  throw new Error("NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont requis.");
}

export const db = createClient(url, key, { auth: { persistSession: false } });
