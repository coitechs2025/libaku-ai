-- Jauge d'espace pour le Pilotage (appliquee le 18/12/2026).
create or replace function public.libaku_espace() returns json language sql security definer set search_path = '' as $$
  select json_build_object(
    'base', pg_database_size(current_database()),
    'fichiers', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects),
    'nb_cv', (select count(*) from storage.objects where bucket_id = 'cv'),
    'nb_fichiers', (select count(*) from storage.objects));
$$;
revoke execute on function public.libaku_espace() from public, anon, authenticated;
grant execute on function public.libaku_espace() to service_role;
