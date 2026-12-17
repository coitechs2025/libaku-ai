-- Particuliers (consultants, enseignants-chercheurs, etudiants) et familles Bourse / Recherche. Applique le 17/12/2026.
alter table public.opportunities drop constraint if exists opportunities_family_check;
alter table public.opportunities add constraint opportunities_family_check check (family in ('marche','subvention','innovation','bourse','recherche'));
alter table public.organizations add column if not exists profil_individuel text;
alter table public.organizations add column if not exists interets text[] not null default '{}';
update public.organizations set profil_individuel = 'consultant', interets = '{missions}' where org_type = 'consultant' and profil_individuel is null;
insert into public.app_settings(key, value) values ('pilote', '{"actif": true}') on conflict (key) do nothing;
