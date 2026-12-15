-- Corrections apres le premier passage de collecte (15 decembre 2026).
update sources set url='https://www.unwomen.org/en/about-us/procurement', health='inconnu', last_error=null where name='ONU Femmes';
update sources set url='https://www.sadc.int/procurement-opportunities', config='{"motif": "/procurement-opportunities/[a-z0-9-]+"}', health='inconnu', last_error=null where name='SADC';
update sources set url='https://africaprize.raeng.org.uk/about-the-prize/how-to-apply/', health='inconnu', last_error=null where name='Africa Prize for Engineering Innovation';
update sources set connector=null, health='inconnu', notes=coalesce(notes||' · ','')||'Site non lisible automatiquement (blocage ou page dynamique) : a rebrancher'
  where name in ('UNGM','MIT Solve','DGCMP RDC','AFD','Digital Africa','Orange Social Venture Prize','Global South Opportunities','Banque africaine de developpement','Afreximbank','Organisation internationale de la Francophonie','MONUSCO');
insert into sources (name, url, access_type, family, wave, connector, config, notes) values
 ('ONU - Division des achats (avis EOI)', 'https://www.un.org/Depts/ptd/eoi', 'web', 'marche', 3, 'liste', '{"motif": "eoi\\d+\\.pdf", "max": 6}', 'Avis du Secretariat de l''ONU et des missions (dont MONUSCO)'),
 ('VC4A - programmes', 'https://vc4a.com/programs/', 'agregateur', 'innovation', 3, 'liste', '{"max": 5}', null)
on conflict (name) do nothing;
