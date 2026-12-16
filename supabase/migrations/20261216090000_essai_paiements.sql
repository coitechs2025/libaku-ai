-- Essai gratuit (premiere collecte), abonnement paye, paiements Mobile Money et administration.

alter table public.organizations add column if not exists billing_exempt boolean not null default false;
alter table public.organizations add column if not exists trial_ends_at timestamptz;
alter table public.organizations add column if not exists paid_until timestamptz;
alter table public.organizations alter column plan set default 'decouverte';

-- Administrateurs de la plateforme (CO ITECH SOLUTIONS).
create table if not exists public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.platform_admins enable row level security;
create policy platform_admins_soi on public.platform_admins for select to authenticated using (user_id = (select auth.uid()));
grant select on public.platform_admins to authenticated;
grant all on public.platform_admins to service_role;

-- Demandes d'activation declarees par les clients apres un paiement Mobile Money.
create table if not exists public.payment_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  plan text not null check (plan in ('essentiel', 'pro')),
  months int not null check (months in (1, 3, 6, 12)),
  amount_usd numeric(10, 2) not null check (amount_usd > 0),
  operator text not null check (operator in ('mpesa', 'airtel_money', 'orange_money')),
  payer_phone text not null,
  reference text not null unique,
  status text not null default 'en_attente' check (status in ('en_attente', 'valide', 'rejete')),
  validated_by text check (validated_by in ('sms', 'admin')),
  validated_at timestamptz,
  admin_note text,
  created_at timestamptz not null default now()
);
create index if not exists payment_requests_statut on public.payment_requests (status, created_at);
alter table public.payment_requests enable row level security;
create policy payment_requests_lecture_membre on public.payment_requests for select to authenticated using (private.is_member(organization_id));
grant select on public.payment_requests to authenticated;
grant all on public.payment_requests to service_role;

-- SMS de confirmation recus sur les telephones des numeros marchands (transfert automatique).
create table if not exists public.payment_sms (
  id bigint generated always as identity primary key,
  sender text,
  body text not null,
  received_at timestamptz not null default now(),
  matched_request uuid references public.payment_requests(id) on delete set null
);
alter table public.payment_sms enable row level security;
grant all on public.payment_sms to service_role;

-- Reglages de la plateforme (taux CDF, empreinte du jeton SMS).
create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.app_settings enable row level security;
grant all on public.app_settings to service_role;
