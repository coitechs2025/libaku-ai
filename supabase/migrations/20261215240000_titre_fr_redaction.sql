alter table public.opportunities add column if not exists title_fr text;
alter table public.opportunities add column if not exists attachments_read int not null default 0;

-- Brouillons de reponse generes par l'IA (un par correspondance).
create table if not exists public.match_drafts (
  match_id uuid primary key references public.matches(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  content jsonb not null,
  model text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.match_drafts enable row level security;
create policy match_drafts_lecture_membre on public.match_drafts for select to authenticated using (private.is_member(organization_id));
grant select on public.match_drafts to authenticated;
grant all on public.match_drafts to service_role;

-- Suivi des candidatures : date de mise a jour du statut.
alter table public.matches add column if not exists status_changed_at timestamptz;
