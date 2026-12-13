alter table public.matches add column if not exists score_details jsonb;
comment on column public.matches.score_details is 'Detail du score : pertinence (/45), eligibilite (/35), faisabilite (/20).';
