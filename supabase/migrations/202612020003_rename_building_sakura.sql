-- Update existing building name from Gedung Seroja to Gedung Sakura
alter table public.laboratories
  alter column building set default 'Gedung Sakura';

update public.laboratories
set building = 'Gedung Sakura'
where code in ('SW1', 'SW2')
  and building = 'Gedung Seroja';

update public.sop_documents
set scope = replace(scope, 'Gedung Seroja', 'Gedung Sakura')
where scope like '%Gedung Seroja%';
