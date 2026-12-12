-- Libaku AI : securite par entreprise (RLS), fonctions d'aide et triggers
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.is_member(org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m where m.organization_id = org and m.user_id = (select auth.uid()));
$$;

create or replace function private.is_admin(org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m where m.organization_id = org and m.user_id = (select auth.uid()) and m.role = 'admin');
$$;

revoke all on function private.is_member(uuid), private.is_admin(uuid) from public, anon;
grant execute on function private.is_member(uuid), private.is_admin(uuid) to authenticated;

create or replace function private.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end; $$;

create trigger organizations_touch before update on public.organizations for each row execute function private.touch_updated_at();
create trigger opportunities_touch before update on public.opportunities for each row execute function private.touch_updated_at();
create trigger matches_touch before update on public.matches for each row execute function private.touch_updated_at();
create trigger legal_info_touch before update on public.legal_info for each row execute function private.touch_updated_at();

alter table public.organizations enable row level security;
alter table public.members enable row level security;
alter table public.sources enable row level security;
alter table public.raw_items enable row level security;
alter table public.opportunities enable row level security;
alter table public.matches enable row level security;
alter table public.alerts enable row level security;
alter table public.payments enable row level security;
alter table public.legal_info enable row level security;
alter table public.error_reports enable row level security;

create policy org_select on public.organizations for select to authenticated using (private.is_member(id));
create policy org_update on public.organizations for update to authenticated using (private.is_admin(id)) with check (private.is_admin(id));

create policy members_select on public.members for select to authenticated using (private.is_member(organization_id));
create policy members_admin_insert on public.members for insert to authenticated with check (private.is_admin(organization_id));
create policy members_admin_update on public.members for update to authenticated using (private.is_admin(organization_id)) with check (private.is_admin(organization_id));
create policy members_admin_delete on public.members for delete to authenticated using (private.is_admin(organization_id));

create policy sources_select on public.sources for select to authenticated using (true);
create policy opportunities_select on public.opportunities for select to authenticated using (true);
-- raw_items : aucune politique = acces serveur (service role) uniquement

create policy matches_select on public.matches for select to authenticated using (private.is_member(organization_id));
create policy matches_update on public.matches for update to authenticated using (private.is_member(organization_id)) with check (private.is_member(organization_id));

create policy alerts_select on public.alerts for select to authenticated using (private.is_member(organization_id));
create policy payments_select on public.payments for select to authenticated using (private.is_member(organization_id));

create policy legal_select on public.legal_info for select to authenticated using (private.is_member(organization_id));
create policy legal_insert on public.legal_info for insert to authenticated with check (private.is_admin(organization_id));
create policy legal_update on public.legal_info for update to authenticated using (private.is_admin(organization_id)) with check (private.is_admin(organization_id));
create policy legal_delete on public.legal_info for delete to authenticated using (private.is_admin(organization_id));

create policy reports_insert on public.error_reports for insert to authenticated with check (reported_by = (select auth.uid()));
create policy reports_select on public.error_reports for select to authenticated using (reported_by = (select auth.uid()));

revoke all on all tables in schema public from anon;
