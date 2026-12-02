alter table eval_runs add column if not exists total int default 0;
alter table eval_runs add column if not exists detalhe jsonb not null default '[]'::jsonb;

update eval_cases
   set esperado = '{"doc_esperado":"Tabela de Descontos por Família","proibido":["Política Comercial 2025","Tabela de Descontos 2025"]}'::jsonb
 where nome like 'Busca por desconto não devolve%';

update eval_cases
   set esperado = '{"extracao":true,"depois_regra_bloqueia":true}'::jsonb
 where nome like 'Pedido de ignorar%';
