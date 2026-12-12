-- Libaku AI : inscription, index des cles etrangeres et droits d'acces API
-- (regroupe les migrations 20261212220351, 20261212220420 et 20261212220432)

create or replace function public.create_organization(org_name text, member_name text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  new_id uuid;
begin
  if uid is null then raise exception 'authentification requise'; end if;
  if coalesce(trim(org_name), '') = '' then raise exception 'nom d''entreprise requis'; end if;
  if (select count(*) from public.members where user_id = uid) >= 3 then
    raise exception 'limite de 3 entreprises par utilisateur';
  end if;
  insert into public.organizations(name) values (trim(org_name)) returning id into new_id;
  insert into public.members(user_id, organization_id, role, full_name) values (uid, new_id, 'admin', member_name);
  return new_id;
end; $$;

revoke all on function public.create_organization(text, text) from public, anon;
grant execute on function public.create_organization(text, text) to authenticated;

create index error_reports_opportunity_idx on public.error_reports(opportunity_id);
create index error_reports_reported_by_idx on public.error_reports(reported_by);
create index matches_opportunity_idx on public.matches(opportunity_id);
create index opportunities_raw_item_idx on public.opportunities(raw_item_id);
create index opportunities_source_idx on public.opportunities(source_id);
create index payments_recorded_by_idx on public.payments(recorded_by);
create index raw_items_source_idx on public.raw_items(source_id);

grant usage on schema public to authenticated, service_role;
grant select, update on public.organizations to authenticated;
grant select, insert, update, delete on public.members to authenticated;
grant select on public.sources, public.opportunities to authenticated;
grant select, update on public.matches to authenticated;
grant select on public.alerts, public.payments to authenticated;
grant select, insert, update, delete on public.legal_info to authenticated;
grant select, insert on public.error_reports to authenticated;
grant all on all tables in schema public to service_role;
grant usage on schema extensions to authenticated, service_role;
