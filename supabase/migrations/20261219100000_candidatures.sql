-- Dossier de candidature d'un expert (CV adapte a l'offre + lettre de motivation), un par correspondance.
create table if not exists public.match_candidatures (
  match_id uuid primary key references public.matches(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  content jsonb not null,
  model text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.match_candidatures enable row level security;
create policy match_candidatures_lecture_membre on public.match_candidatures for select to authenticated using (private.is_member(organization_id));
create index if not exists match_candidatures_org on public.match_candidatures(organization_id);
grant select, insert, update, delete on public.match_candidatures to service_role;
grant select on public.match_candidatures to authenticated;
