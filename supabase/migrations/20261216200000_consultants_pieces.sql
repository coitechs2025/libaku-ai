-- Consultants independants (CV) et pieces legales selon le type d'organisation.

-- Pieces : entreprises -> RCCM + ID Nat ; ONG/ASBL -> personnalite juridique + autorisation ;
-- universites -> acte de creation. Les anciens types restent acceptes pour les donnees existantes.
alter table public.legal_info drop constraint if exists legal_info_doc_type_check;
alter table public.legal_info add constraint legal_info_doc_type_check check (doc_type in (
  'rccm', 'id_nat', 'personnalite_juridique', 'autorisation_fonctionnement', 'acte_creation',
  'nif', 'cnss', 'inpp', 'onem', 'arsp', 'attestation_fiscale', 'agrement', 'licence', 'certification', 'autre'));

-- Formule consultant.
alter table public.organizations drop constraint if exists organizations_plan_check;
alter table public.organizations add constraint organizations_plan_check check (plan in ('decouverte', 'consultant', 'essentiel', 'pro', 'cabinet', 'pilote'));
alter table public.payment_requests drop constraint if exists payment_requests_plan_check;
alter table public.payment_requests add constraint payment_requests_plan_check check (plan in ('consultant', 'essentiel', 'pro'));

-- Profil consultant : texte du CV (pour le score), metadonnees du fichier.
alter table public.organizations add column if not exists cv_text text;
alter table public.organizations add column if not exists cv_path text;
alter table public.organizations add column if not exists cv_updated_at timestamptz;
alter table public.organizations add column if not exists headline text;
alter table public.organizations add column if not exists years_experience int;
alter table public.organizations add column if not exists languages text[] not null default '{}';
alter table public.organizations add column if not exists education text[] not null default '{}';

-- Public vise par une annonce : organisations, consultants individuels, ou les deux.
alter table public.opportunities add column if not exists audience text not null default 'organisation'
  check (audience in ('organisation', 'consultant', 'tous'));
update public.opportunities set audience = case
  when coalesce(title_fr, title) ~* '(firme|cabinet|bureau d.?[ée]tudes|consulting firm|soci[ée]t[ée]|entreprise)' then 'organisation'
  when coalesce(title_fr, title) ~* '(consultant[e]?s? +(individuel|national|nationale|international|internationale|ind[ée]pendant)|individual consultant|consultance individuelle|expert[e]? +(individuel|national|international))' then 'consultant'
  when coalesce(title_fr, title) ~* '(consultant|consultance|consultancy|expert)' then 'tous'
  else 'organisation' end;

-- CV : stockage prive, accessible uniquement aux membres de l'organisation (dossier = id de l'organisation).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cv', 'cv', false, 5242880, array['application/pdf'])
on conflict (id) do nothing;
create policy cv_lecture_membre on storage.objects for select to authenticated
  using (bucket_id = 'cv' and private.is_member(((storage.foldername(name))[1])::uuid));
create policy cv_ecriture_admin on storage.objects for insert to authenticated
  with check (bucket_id = 'cv' and private.is_admin(((storage.foldername(name))[1])::uuid));
create policy cv_maj_admin on storage.objects for update to authenticated
  using (bucket_id = 'cv' and private.is_admin(((storage.foldername(name))[1])::uuid));
create policy cv_suppression_admin on storage.objects for delete to authenticated
  using (bucket_id = 'cv' and private.is_admin(((storage.foldername(name))[1])::uuid));
