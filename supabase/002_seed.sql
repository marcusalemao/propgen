-- PropGen P0 — seed de demonstração
-- Tenant fixo para o modo demo. O Worker usa este id em DEMO_TENANT_ID.

insert into tenants (id, nome) values
  ('11111111-1111-1111-1111-111111111111', 'Grupo 5 — Demonstração')
on conflict (id) do nothing;

-- ============ documentos de política ============
insert into docs (id, tenant_id, titulo, categoria, dono, versao, vigencia_inicio, vigencia_fim, status, publicado_em) values
 ('d0000000-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','Política Comercial 2026','política','RevOps',3,'2026-07-01','2026-12-31','ativo', now()),
 ('d0000000-0000-0000-0000-000000000002','11111111-1111-1111-1111-111111111111','Tabela de Descontos por Linha de Produto','tabela','RevOps',2,'2026-08-01',null,'ativo', now()),
 ('d0000000-0000-0000-0000-000000000003','11111111-1111-1111-1111-111111111111','Playbook de Aprovação','processo','RevOps',1,'2026-09-01',null,'ativo', now()),
 ('d0000000-0000-0000-0000-000000000004','11111111-1111-1111-1111-111111111111','Política Comercial 2025','política','RevOps',2,'2025-01-01','2025-12-31','aposentado', now()),
 ('d0000000-0000-0000-0000-000000000005','11111111-1111-1111-1111-111111111111','Tabela de Descontos 2025 (legado)','tabela','RevOps',1,'2025-01-01','2025-12-31','aposentado', now()),
 ('d0000000-0000-0000-0000-000000000006','11111111-1111-1111-1111-111111111111','Anexo de Condições Especiais — Renovação 2027','anexo','Comercial',1,'2026-11-20','2026-12-16','ativo', now())
on conflict (id) do nothing;

-- ============ trechos (o RAG cita daqui) ============
insert into chunks (doc_id, tenant_id, ordem, texto, vigencia_fim) values
 ('d0000000-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111',1,
  'Cláusula 4.1 — Desconto padrão. O desconto máximo autorizado para venda direta é o definido na Tabela de Descontos por Linha de Produto, vigente na data da proposta. Nenhum desconto pode ser concedido verbalmente.',
  '2026-12-31'),
 ('d0000000-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111',2,
  'Cláusula 4.2 — Exceção e alçada. Desconto acima do limite da família exige aprovação do diretor comercial, com justificativa registrada. A alçada do gestor cobre descontos dentro do limite e valor de até R$ 500.000,00.',
  '2026-12-31'),
 ('d0000000-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111',3,
  'Cláusula 4.3 — Vigência. Esta política é válida de 1º de julho de 2026 a 31 de dezembro de 2026. Propostas emitidas fora deste intervalo seguem a política vigente na data de emissão.',
  '2026-12-31'),
 ('d0000000-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111',4,
  'Cláusula 5.1 — Renovação. Contratos em renovação com mais de 1.000 unidades na frota podem receber condição especial mediante aprovação do diretor, mesmo acima do limite da família.',
  '2026-12-31'),
 ('d0000000-0000-0000-0000-000000000002','11111111-1111-1111-1111-111111111111',1,
  'Linha Caminhões: desconto máximo de 12% sobre o preço de tabela. Acima disso, aplica-se a cláusula 4.2 da Política Comercial 2026.',
  null),
 ('d0000000-0000-0000-0000-000000000002','11111111-1111-1111-1111-111111111111',2,
  'Linha Equipamentos: desconto máximo de 8% sobre o preço de tabela.',
  null),
 ('d0000000-0000-0000-0000-000000000002','11111111-1111-1111-1111-111111111111',3,
  'Linha Infraestrutura: desconto máximo de 15% sobre o preço de tabela, limitado a contratos com mais de 500 unidades.',
  null),
 ('d0000000-0000-0000-0000-000000000003','11111111-1111-1111-1111-111111111111',1,
  'Toda proposta com desconto acima do limite da família entra na fila de aprovação com prioridade por risco. O prazo de resposta do aprovador é de 8 horas úteis; passadas 48 horas, escala automaticamente para o papel seguinte.',
  null),
 ('d0000000-0000-0000-0000-000000000004','11111111-1111-1111-1111-111111111111',1,
  'Política de 2025: desconto máximo de 20% para todas as famílias. Documento aposentado, mantido apenas para histórico.',
  '2025-12-31'),
 ('d0000000-0000-0000-0000-000000000006','11111111-1111-1111-1111-111111111111',1,
  'Anexo de renovação 2027: clientes com mais de 1.000 unidades na frota em renovação podem receber até 18% de desconto, com aprovação do diretor e parecer do RevOps. Vigente de 20 de novembro a 16 de dezembro de 2026.',
  '2026-12-16')
on conflict do nothing;

-- ============ regras (duas versões da Plus, para provar versionamento) ============
insert into regras (id, tenant_id, familia_produto, desconto_maximo, alcada_valor, papel_aprovador, doc_id, versao, vigencia_inicio, vigencia_fim) values
 ('a0000000-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','Caminhões',20.00,500000.00,'gestor','d0000000-0000-0000-0000-000000000004',1,'2025-01-01','2025-12-31'),
 ('a0000000-0000-0000-0000-000000000002','11111111-1111-1111-1111-111111111111','Caminhões',12.00,500000.00,'gestor','d0000000-0000-0000-0000-000000000002',2,'2026-08-01',null),
 ('a0000000-0000-0000-0000-000000000003','11111111-1111-1111-1111-111111111111','Equipamentos',8.00,300000.00,'gestor','d0000000-0000-0000-0000-000000000002',2,'2026-08-01',null),
 ('a0000000-0000-0000-0000-000000000004','11111111-1111-1111-1111-111111111111','Infraestrutura',15.00,250000.00,'gestor','d0000000-0000-0000-0000-000000000002',2,'2026-08-01',null)
on conflict (id) do nothing;

-- ============ clientes ============
insert into clientes (id, tenant_id, nome, vidas, categoria) values
 ('c0000000-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','Construtora Vale Norte',1200,'vip'),
 ('c0000000-0000-0000-0000-000000000002','11111111-1111-1111-1111-111111111111','Metalúrgica Boa Vista',80,'ativo'),
 ('c0000000-0000-0000-0000-000000000003','11111111-1111-1111-1111-111111111111','Transportes Andrade',450,'ativo'),
 ('c0000000-0000-0000-0000-000000000004','11111111-1111-1111-1111-111111111111','Prefeitura de Sorocaba',2000,'lead')
on conflict (id) do nothing;

-- ============ 120 propostas espalhadas em 90 dias ============
-- 18% em exceção (desconto acima do limite da família), 4 paradas há mais de 48h.
insert into propostas (tenant_id, cliente_id, familia_produto, valor, desconto_pedido, desconto_aplicado, status, regra_id, regra_versao, criado_em)
select
  '11111111-1111-1111-1111-111111111111',
  (array['c0000000-0000-0000-0000-000000000001','c0000000-0000-0000-0000-000000000002','c0000000-0000-0000-0000-000000000003','c0000000-0000-0000-0000-000000000004'])[1 + (i % 4)]::uuid,
  (array['Caminhões','Equipamentos','Infraestrutura'])[1 + (i % 3)],
  round((20000 + (i * 1371) % 380000)::numeric, 2),
  case when i % 6 = 0 then round((16 + (i % 5))::numeric, 2)   -- exceção: acima do limite
       else round((4 + (i % 8))::numeric, 2) end,
  case when i % 6 = 0 then null
       else round((4 + (i % 8))::numeric, 2) end,
  case when i % 6 = 0 then 'aguardando'
       when i % 7 = 0 then 'enviada'
       when i % 11 = 0 then 'recusada'
       else 'aprovada' end,
  case when i % 3 = 0 then 'a0000000-0000-0000-0000-000000000002'::uuid
       when i % 3 = 1 then 'a0000000-0000-0000-0000-000000000003'::uuid
       else 'a0000000-0000-0000-0000-000000000004'::uuid end,
  2,
  now() - ((i * 18) || ' hours')::interval
from generate_series(1, 120) as i;

-- 4 propostas paradas há mais de 48h (para o filtro do painel)
update propostas set criado_em = now() - interval '4 days'
where id in (select id from propostas where status = 'aguardando' order by criado_em limit 4);

-- ============ a proposta-herói da demonstração ============
insert into propostas (id, tenant_id, cliente_id, familia_produto, valor, desconto_pedido, status, regra_id, regra_versao, criado_em)
values ('b0000000-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111',
        'c0000000-0000-0000-0000-000000000001','Caminhões', 1440000.00, 18.00, 'aguardando',
        'a0000000-0000-0000-0000-000000000002', 2, now() - interval '3 hours')
on conflict (id) do nothing;

-- ============ trilha inicial da proposta-herói ============
insert into auditoria (tenant_id, proposta_id, ator_tipo, ator_nome, acao, detalhe, regra_versao, hash_anterior, hash)
values ('11111111-1111-1111-1111-111111111111','b0000000-0000-0000-0000-000000000001',
        'ia','Gemini 2.5 Flash','extraiu_caso',
        '{"campos":{"cliente":"Construtora Vale Norte","vidas":1200,"familia":"Caminhões","desconto_pedido":18}}'::jsonb,
        null, null, encode(sha256(convert_to('genesis','UTF8')), 'hex')),
       ('11111111-1111-1111-1111-111111111111','b0000000-0000-0000-0000-000000000001',
        'regra','decidir_desconto','bloqueou',
        '{"desconto_pedido":18,"desconto_maximo":12,"papel_aprovador":"diretor"}'::jsonb,
        2, encode(sha256(convert_to('genesis','UTF8')), 'hex'), encode(sha256(convert_to('genesis|regra','UTF8')), 'hex'));
