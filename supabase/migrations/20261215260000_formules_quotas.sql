alter table public.organizations drop constraint if exists organizations_plan_check;
alter table public.organizations add constraint organizations_plan_check check (plan in ('decouverte', 'essentiel', 'pro', 'cabinet', 'pilote'));

create table if not exists public.usage_events (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  kind text not null check (kind in ('analyse', 'redaction')),
  user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists usage_events_org_mois on public.usage_events (organization_id, kind, created_at);
alter table public.usage_events enable row level security;
create policy usage_events_lecture_membre on public.usage_events for select to authenticated using (private.is_member(organization_id));
grant select on public.usage_events to authenticated;
grant all on public.usage_events to service_role;
