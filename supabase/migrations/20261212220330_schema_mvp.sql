-- Libaku AI : schema du MVP (applique sur le projet Supabase le 12/12/2026)
create extension if not exists vector with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- Entreprises clientes et leur profil
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique,
  legal_status text,
  org_type text,
  created_year int,
  annual_budget_usd numeric(14,2),
  sectors text[] not null default '{}',
  countries text[] not null default '{CD}',
  keywords text[] not null default '{}',
  amount_min_usd numeric(14,2),
  amount_max_usd numeric(14,2),
  language text not null default 'fr',
  plan text not null default 'pilote' check (plan in ('pilote','essentiel','pro','cabinet')),
  startup_stage text check (startup_stage in ('idee','prototype','premiers_revenus','croissance')),
  founders_under_35 boolean,
  women_led boolean,
  technologies text[] not null default '{}',
  whatsapp_number text,
  alert_email text,
  profile_embedding extensions.vector(1024),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Lien utilisateur <-> entreprise
create table public.members (
  user_id uuid not null references auth.users(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  role text not null default 'membre' check (role in ('admin','membre')),
  full_name text,
  created_at timestamptz not null default now(),
  primary key (user_id, organization_id)
);
create index members_org_idx on public.members(organization_id);

-- Sites surveilles
create table public.sources (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  url text,
  access_type text not null check (access_type in ('web','api','email','manuel','agregateur')),
  family text not null default 'mixte' check (family in ('marche','subvention','innovation','mixte')),
  wave int not null default 1,
  is_active boolean not null default true,
  last_collected_at timestamptz,
  last_item_at timestamptz,
  health text not null default 'inconnu' check (health in ('ok','degrade','en_panne','inconnu')),
  last_error text,
  notes text,
  created_at timestamptz not null default now()
);

-- Pages brutes collectees (acces serveur uniquement)
create table public.raw_items (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.sources(id) on delete cascade,
  url text not null,
  content_hash text not null unique,
  content text,
  collected_at timestamptz not null default now(),
  processed_at timestamptz,
  process_error text
);
create index raw_items_unprocessed_idx on public.raw_items(collected_at) where processed_at is null;

-- Opportunites extraites par l'IA (catalogue partage)
create table public.opportunities (
  id uuid primary key default gen_random_uuid(),
  source_id uuid references public.sources(id) on delete set null,
  raw_item_id uuid references public.raw_items(id) on delete set null,
  family text not null check (family in ('marche','subvention','innovation')),
  opp_type text,
  title text not null,
  issuer text,
  countries text[] not null default '{}',
  sectors text[] not null default '{}',
  amount_min numeric(16,2),
  amount_max numeric(16,2),
  currency text,
  amount_usd numeric(16,2),
  deadline timestamptz,
  published_at timestamptz,
  required_documents text[] not null default '{}',
  eligible_org_types text[] not null default '{}',
  cofinancing_pct numeric(5,2),
  duration_months int,
  is_consortium boolean,
  is_dilutive boolean,
  startup_stages text[] not null default '{}',
  max_company_age_years int,
  max_founder_age int,
  original_language text,
  summary_fr text,
  tdr_summary jsonb,
  url text not null,
  fingerprint text not null unique,
  embedding extensions.vector(1024),
  status text not null default 'ouvert' check (status in ('ouvert','clos','annule')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index opportunities_deadline_idx on public.opportunities(deadline);
create index opportunities_family_idx on public.opportunities(family, status);
create index opportunities_countries_idx on public.opportunities using gin(countries);
create index opportunities_sectors_idx on public.opportunities using gin(sectors);
create index opportunities_title_trgm_idx on public.opportunities using gin(title extensions.gin_trgm_ops);
create index opportunities_embedding_idx on public.opportunities using hnsw (embedding extensions.vector_cosine_ops);

-- Score d'une opportunite pour une entreprise
create table public.matches (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  score int not null check (score between 0 and 100),
  explanation text,
  missing_documents text[] not null default '{}',
  status text not null default 'a_etudier' check (status in ('a_etudier','en_cours','soumis','gagne','perdu','ignore')),
  is_favorite boolean not null default false,
  feedback text check (feedback in ('pertinent','pas_pertinent')),
  alerted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, opportunity_id)
);
create index matches_org_score_idx on public.matches(organization_id, score desc);

-- Historique des alertes envoyees
create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  channel text not null check (channel in ('email','whatsapp')),
  sent_at timestamptz not null default now(),
  opportunity_count int not null default 0,
  status text not null default 'envoye' check (status in ('envoye','echec')),
  error text
);
create index alerts_org_idx on public.alerts(organization_id, sent_at desc);

-- Paiements manuels (Mobile Money, virement)
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  amount numeric(12,2) not null,
  currency text not null default 'USD',
  method text not null check (method in ('mpesa','orange_money','airtel_money','virement','especes','autre')),
  reference text,
  period_start date,
  period_end date,
  invoice_number text unique,
  recorded_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create index payments_org_idx on public.payments(organization_id);

-- Registre des informations legales (aucun fichier stocke)
create table public.legal_info (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  doc_type text not null check (doc_type in ('rccm','id_nat','nif','cnss','attestation_fiscale','agrement','licence','certification','autre')),
  label text,
  number text,
  issuer text,
  issued_at date,
  expires_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index legal_info_org_idx on public.legal_info(organization_id);
create index legal_info_expiry_idx on public.legal_info(expires_at);

-- Signalements d'erreur sur une annonce
create table public.error_reports (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  reported_by uuid references auth.users(id) on delete set null,
  reason text not null check (reason in ('date_fausse','doublon','appel_clos','montant_faux','autre')),
  comment text,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
