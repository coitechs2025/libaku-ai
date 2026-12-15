create table public.org_experiences (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null,
  client text,
  funder text,
  country text default 'CD',
  year_start int,
  year_end int,
  amount_usd numeric(16,2),
  role text check (role in ('titulaire','consortium','sous_traitant')),
  sectors text[] not null default '{}',
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index org_experiences_org_idx on public.org_experiences(organization_id);
alter table public.org_experiences enable row level security;
create policy exp_select on public.org_experiences for select to authenticated using (private.is_member(organization_id));
create policy exp_insert on public.org_experiences for insert to authenticated with check (private.is_admin(organization_id));
create policy exp_update on public.org_experiences for update to authenticated using (private.is_admin(organization_id)) with check (private.is_admin(organization_id));
create policy exp_delete on public.org_experiences for delete to authenticated using (private.is_admin(organization_id));
create trigger org_experiences_touch before update on public.org_experiences for each row execute function private.touch_updated_at();
grant select, insert, update, delete on public.org_experiences to authenticated;
grant all on public.org_experiences to service_role;

create table public.match_analyses (
  match_id uuid primary key references public.matches(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  verdict text not null check (verdict in ('eligible','partiel','non_eligible','a_verifier')),
  eligibility_score int check (eligibility_score between 0 and 100),
  analysis jsonb not null,
  model text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index match_analyses_org_idx on public.match_analyses(organization_id);
alter table public.match_analyses enable row level security;
create policy ana_select on public.match_analyses for select to authenticated using (private.is_member(organization_id));
grant select on public.match_analyses to authenticated;
grant all on public.match_analyses to service_role;
