-- Connecteurs generiques : chaque source declare son connecteur et sa configuration.
alter table public.sources add column if not exists connector text
  check (connector in ('mediacongo', 'rss', 'liste', 'page', 'banque_mondiale'));
alter table public.sources add column if not exists config jsonb not null default '{}'::jsonb;

-- Sources existantes : branchement.
update public.sources set connector = 'mediacongo' where name = 'Mediacongo';
update public.sources set connector = 'rss', access_type = 'agregateur', url = 'https://www.opportunitiesforafricans.com/feed/' where name = 'Opportunities for Africans';
update public.sources set connector = 'rss', url = 'https://afri-carrieres.com/feed/' where name = 'Afri-Carrieres';
update public.sources set connector = 'rss', access_type = 'web', url = 'https://reliefweb.int/jobs/rss.xml?advanced-search=%28TY264%29',
  notes = 'Missions de consultance (type 264)' where name = 'ReliefWeb';
update public.sources set connector = 'banque_mondiale', url = 'https://search.worldbank.org/api/v2/procnotices' where name = 'Banque mondiale';
update public.sources set connector = 'liste', url = 'https://procurement-notices.undp.org/', config = '{"motif": "view_notice\\.cfm\\?notice_id=\\d+", "max": 6}' where name = 'PNUD';
update public.sources set connector = 'liste', url = 'https://www.ungm.org/Public/Notice', config = '{"motif": "/Public/Notice/\\d+"}' where name = 'UNGM';
update public.sources set connector = 'liste', url = 'https://www.afdb.org/en/projects-and-operations/procurement' where name = 'Banque africaine de developpement';
update public.sources set connector = 'liste', url = 'https://www.armp-rdc.org/' where name = 'ARMP RDC';
update public.sources set connector = 'liste', url = 'https://www.dgcmp.cd/' where name = 'DGCMP RDC';
update public.sources set connector = 'liste', url = 'https://www.enabel.be/fr/marches-publics/' where name = 'Enabel';
update public.sources set connector = 'liste', url = 'https://afd.dgmarket.com/' where name = 'AFD';
update public.sources set connector = 'liste', url = 'https://www.francophonie.org/appels-projets-candidatures' where name = 'Organisation internationale de la Francophonie';
update public.sources set connector = 'liste', url = 'https://africacdc.org/procurement/' where name = 'Africa CDC';
update public.sources set connector = 'liste', url = 'https://www.grandchallenges.ca/funding-opportunities/' where name = 'Grand Challenges Canada';
update public.sources set connector = 'liste', url = 'https://gcgh.grandchallenges.org/challenges' where name = 'Fondation Gates (Grand Challenges)';
update public.sources set connector = 'page' where name in ('UNICEF Venture Fund', 'Google for Startups Accelerator Africa', 'PNUD timbuktoo');
update public.sources set connector = 'page', url = 'https://www.tonyelumelufoundation.org/' where name = 'Fondation Tony Elumelu';
update public.sources set connector = 'page', url = 'https://challengesvp.orange.com/' where name = 'Orange Social Venture Prize';
update public.sources set connector = 'page', url = 'https://digital-africa.co/' where name = 'Digital Africa';

-- Nouvelles sources.
insert into public.sources (name, url, access_type, family, wave, connector, config) values
  ('fundsforNGOs', 'https://www2.fundsforngos.org/feed/', 'agregateur', 'subvention', 3, 'rss', '{"max": 8}'),
  ('Funds for Companies', 'https://fundsforcompanies.fundsforngos.org/feed/', 'agregateur', 'subvention', 3, 'rss', '{"max": 6}'),
  ('Opportunity Desk', 'https://opportunitydesk.org/feed/', 'agregateur', 'mixte', 3, 'rss', '{"max": 6, "filtre": "grant|fund|prize|challenge|call|accelerat|fellowship|award|program|competition|innovation"}'),
  ('After School Africa', 'https://www.afterschoolafrica.com/feed/', 'agregateur', 'mixte', 3, 'rss', '{"max": 5, "filtre": "grant|fund|prize|challenge|accelerat|fellowship|award|competition|entrepreneur|startup"}'),
  ('Opportunities Circle', 'https://www.opportunitiescircle.com/feed/', 'agregateur', 'mixte', 3, 'rss', '{"max": 5, "filtre": "grant|fund|prize|challenge|accelerat|fellowship|award|competition|entrepreneur|startup"}'),
  ('Global South Opportunities', 'https://www.globalsouthopportunities.com/feed/', 'agregateur', 'mixte', 3, 'rss', '{"max": 5, "filtre": "grant|fund|prize|challenge|accelerat|fellowship|award|competition|call"}'),
  ('Disrupt Africa', 'https://disrupt-africa.com/feed/', 'agregateur', 'innovation', 3, 'rss', '{"max": 4, "filtre": "applications|apply|call|accelerat|programme|program|competition|prize|fund"}'),
  ('Banque mondiale - Congo (RDC)', 'https://search.worldbank.org/api/v2/procnotices', 'api', 'marche', 3, 'banque_mondiale', '{"params": {"qterm": "Democratic Republic of Congo"}, "max": 8}'),
  ('Banque mondiale - services de consultants', 'https://search.worldbank.org/api/v2/procnotices', 'api', 'marche', 3, 'banque_mondiale', '{"params": {"qterm": "consulting services Africa"}, "max": 6}'),
  ('OIM (IOM)', 'https://www.iom.int/procurement-opportunities', 'web', 'marche', 3, 'liste', '{}'),
  ('ONU Femmes', 'https://www.unwomen.org/en/about-us/procurement/contract-opportunities', 'web', 'marche', 3, 'liste', '{}'),
  ('MONUSCO', 'https://monusco.unmissions.org/en/procurement', 'web', 'marche', 3, 'liste', '{}'),
  ('Union africaine', 'https://au.int/en/bids', 'web', 'marche', 3, 'liste', '{}'),
  ('SADC', 'https://www.sadc.int/procurement', 'web', 'marche', 3, 'liste', '{}'),
  ('Afreximbank', 'https://www.afreximbank.com/procurement/', 'web', 'marche', 3, 'liste', '{}'),
  ('AECF (Africa Enterprise Challenge Fund)', 'https://www.aecfafrica.org/', 'web', 'subvention', 3, 'liste', '{}'),
  ('IDRC / CRDI', 'https://idrc-crdi.ca/en/funding', 'web', 'subvention', 3, 'liste', '{}'),
  ('Wellcome', 'https://wellcome.org/research-funding/schemes', 'web', 'subvention', 3, 'liste', '{"max": 4}'),
  ('Global Innovation Fund', 'https://www.globalinnovation.fund/', 'web', 'innovation', 3, 'page', '{}'),
  ('Africa Prize for Engineering Innovation', 'https://raeng.org.uk/africa-prize', 'web', 'innovation', 3, 'page', '{}'),
  ('Hult Prize', 'https://www.hultprize.org/', 'web', 'innovation', 3, 'page', '{}'),
  ('MIT Solve', 'https://solve.mit.edu/challenges', 'web', 'innovation', 3, 'liste', '{"max": 4}'),
  ('Challenge Works', 'https://challengeworks.org/', 'web', 'innovation', 3, 'liste', '{"max": 4}'),
  ('GSMA Innovation Fund', 'https://www.gsma.com/solutions-and-impact/connectivity-for-good/mobile-for-development/the-gsma-innovation-fund/', 'web', 'innovation', 3, 'page', '{}'),
  ('Devex', 'https://www.devex.com/funding', 'web', 'mixte', 4, null, '{}')
on conflict (name) do update set url = excluded.url, connector = excluded.connector, config = excluded.config;
