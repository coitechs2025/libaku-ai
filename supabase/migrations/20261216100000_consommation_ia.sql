-- Journal des appels IA (tokens reels) pour suivre la consommation de credits Anthropic.
create table if not exists public.ai_usage (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('extraction', 'analyse', 'redaction')),
  model text,
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists ai_usage_date on public.ai_usage (created_at);
alter table public.ai_usage enable row level security;
grant all on public.ai_usage to service_role;
