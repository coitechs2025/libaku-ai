alter table public.organizations
  add column if not exists province text,
  add column if not exists city text,
  add column if not exists website text,
  add column if not exists description text,
  add column if not exists employees_range text,
  add column if not exists onboarding_completed_at timestamptz;

alter table public.legal_info drop constraint if exists legal_info_doc_type_check;
alter table public.legal_info add constraint legal_info_doc_type_check
  check (doc_type in ('rccm','id_nat','nif','cnss','inpp','onem','arsp','attestation_fiscale','agrement','licence','certification','autre'));
