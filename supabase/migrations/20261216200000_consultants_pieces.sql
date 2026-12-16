-- LIBAKU AI : consultants independants, pieces legales par type d'organisation, formules a 3 niveaux.
-- A executer une seule fois (Supabase > SQL Editor > New query > coller > Run). Sans effet si deja applique.

alter table public.legal_info drop constraint if exists legal_info_doc_type_check;
alter table public.legal_info add constraint legal_info_doc_type_check check (doc_type in (
  'rccm', 'id_nat', 'personnalite_juridique', 'autorisation_fonctionnement', 'acte_creation',
  'nif', 'cnss', 'inpp', 'onem', 'arsp', 'attestation_fiscale', 'agrement', 'licence', 'certification', 'autre'));

alter table public.organizations drop constraint if exists organizations_plan_check;
alter table public.organizations add constraint organizations_plan_check check (plan in (
  'decouverte', 'consultant', 'consultant_veille', 'consultant_cv', 'consultant_offre', 'essentiel', 'pro', 'expert', 'cabinet', 'pilote'));
alter table public.payment_requests drop constraint if exists payment_requests_plan_check;
alter table public.payment_requests add constraint payment_requests_plan_check check (plan in (
  'consultant', 'consultant_veille', 'consultant_cv', 'consultant_offre', 'essentiel', 'pro', 'expert'));
alter table public.usage_events drop constraint if exists usage_events_kind_check;
alter table public.usage_events add constraint usage_events_kind_check check (kind in ('analyse', 'redaction', 'cv', 'offre'));
alter table public.ai_usage drop constraint if exists ai_usage_kind_check;
alter table public.ai_usage add constraint ai_usage_kind_check check (kind in ('extraction', 'analyse', 'redaction', 'cv', 'offre'));

alter table public.organizations add column if not exists cv_text text;
alter table public.organizations add column if not exists cv_path text;
alter table public.organizations add column if not exists cv_updated_at timestamptz;
alter table public.organizations add column if not exists headline text;
alter table public.organizations add column if not exists years_experience int;
alter table public.organizations add column if not exists languages text[] not null default '{}';
alter table public.organizations add column if not exists education text[] not null default '{}';

alter table public.opportunities add column if not exists audience text not null default 'organisation';
alter table public.opportunities drop constraint if exists opportunities_audience_check;
alter table public.opportunities add constraint opportunities_audience_check check (audience in ('organisation', 'consultant', 'tous'));
update public.opportunities set audience = case
  when coalesce(title_fr, title) ~* '(firme|cabinet|bureau d.?[ée]tudes|consulting firm|soci[ée]t[ée]|entreprise)' then 'organisation'
  when coalesce(title_fr, title) ~* '(consultant[e]?s? +(individuel|national|nationale|international|internationale|ind[ée]pendant)|individual consultant|consultance individuelle|expert[e]? +(individuel|national|international))' then 'consultant'
  when coalesce(title_fr, title) ~* '(consultant|consultance|consultancy|expert)' then 'tous'
  else 'organisation' end;
update public.sources set config = config || '{"audience": "consultant"}'::jsonb where name = 'ReliefWeb';

-- CV : espace prive (dossier = identifiant du profil), lisible uniquement par ses membres.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cv', 'cv', false, 5242880, array['application/pdf'])
on conflict (id) do nothing;
drop policy if exists cv_lecture_membre on storage.objects;
drop policy if exists cv_ecriture_admin on storage.objects;
drop policy if exists cv_maj_admin on storage.objects;
drop policy if exists cv_suppression_admin on storage.objects;
create policy cv_lecture_membre on storage.objects for select to authenticated
  using (bucket_id = 'cv' and private.is_member(((storage.foldername(name))[1])::uuid));
create policy cv_ecriture_admin on storage.objects for insert to authenticated
  with check (bucket_id = 'cv' and private.is_admin(((storage.foldername(name))[1])::uuid));
create policy cv_maj_admin on storage.objects for update to authenticated
  using (bucket_id = 'cv' and private.is_admin(((storage.foldername(name))[1])::uuid));
create policy cv_suppression_admin on storage.objects for delete to authenticated
  using (bucket_id = 'cv' and private.is_admin(((storage.foldername(name))[1])::uuid));
