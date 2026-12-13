-- Collecte declenchee par le web (/api/cron) + journal des passages.
-- Le jeton lui-meme n'est jamais stocke : seulement son empreinte SHA-256 (ajoutee a part).
create table public.cron_tokens (
  token_hash text primary key,
  label text,
  created_at timestamptz not null default now()
);
alter table public.cron_tokens enable row level security;
revoke all on public.cron_tokens from anon, authenticated;

create table public.cron_runs (
  id uuid primary key default gen_random_uuid(),
  trigger text not null default 'web',
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  summary jsonb,
  error text
);
alter table public.cron_runs enable row level security;
revoke all on public.cron_runs from anon, authenticated;
grant all on public.cron_tokens, public.cron_runs to service_role;
