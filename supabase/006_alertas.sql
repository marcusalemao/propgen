-- PropGen P0 — alertas de urgência ao aprovador
-- Política de escalada versionada + fila de notificações + assinaturas de push.
-- Rodar depois de 001_schema.sql e 003_funcoes_busca_auditoria.sql.

-- ============ política de escalada (versionada, como as regras) ============
create table if not exists alerta_politica (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants,
  degrau int not null check (degrau between 1 and 3),
  horas_limite numeric(6,2) not null,
  versao int not null default 1,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  unique (tenant_id, degrau, versao)
);

-- ============ notificações ============
create table if not exists notificacoes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants,
  proposta_id uuid not null references propostas on delete cascade,
  papel_destino text not null check (papel_destino in ('vendedor','gestor','diretor','revops')),
  degrau int not null,
  urgencia text not null default 'alta' check (urgencia in ('media','alta','critica')),
  titulo text not null,
  corpo text not null,
  chave text not null unique,
  criada_em timestamptz not null default now(),
  lida_em timestamptz,
  push_em timestamptz,
  push_status text
);
create index if not exists notificacoes_abertas_idx on notificacoes (tenant_id, papel_destino, lida_em);

-- ============ assinaturas de push do PWA ============
create table if not exists push_subs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants,
  papel text not null check (papel in ('vendedor','gestor','diretor','revops')),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  criado_em timestamptz not null default now(),
  falhou_em timestamptz,
  erro text
);

-- ============ escalada ============
-- Para cada proposta aguardando, cria a notificação de cada degrau já vencido.
-- Degrau 1 vai para quem a regra manda assinar; degrau 2 sobe um papel; degrau 3 vai para RevOps.
create or replace function escalar_pendencias(p_tenant uuid)
returns int
language plpgsql as $$
declare v_novos int := 0;
begin
  with pendentes as (
    select p.id, p.valor, p.desconto_pedido, p.familia_produto,
           coalesce(c.nome, 'sem cliente') as cliente,
           round(extract(epoch from (now() - p.criado_em)) / 3600.0, 1) as horas,
           case when p.valor > coalesce(r.alcada_valor, 0) then 'diretor'
                else coalesce(r.papel_aprovador, 'gestor') end as papel_regra,
           r.desconto_maximo
      from propostas p
      left join clientes c on c.id = p.cliente_id
      left join regras r on r.id = p.regra_id
     where p.tenant_id = p_tenant
       and p.status = 'aguardando'
  ), vencidos as (
    select d.*, a.degrau, a.horas_limite,
           case a.degrau
             when 1 then d.papel_regra
             when 2 then case d.papel_regra
                           when 'vendedor' then 'gestor'
                           when 'gestor'   then 'diretor'
                           else 'revops'
                         end
             else 'revops'
           end as destino
      from pendentes d
      join alerta_politica a
        on a.tenant_id = p_tenant and a.ativo and d.horas >= a.horas_limite
  ), inseridas as (
    insert into notificacoes (tenant_id, proposta_id, papel_destino, degrau, urgencia, titulo, corpo, chave)
    select p_tenant, v.id, v.destino, v.degrau,
           case when v.degrau >= 3 or v.horas >= v.horas_limite * 2 then 'critica'
                when v.degrau = 2 then 'alta' else 'media' end,
           v.cliente,
           'Desconto de ' || rtrim(rtrim(to_char(v.desconto_pedido, 'FM999D99'), '0'), '.')
             || '% contra teto de ' || rtrim(rtrim(to_char(coalesce(v.desconto_maximo, 0), 'FM999D99'), '0'), '.')
             || '% em ' || v.familia_produto
             || '. Parada há ' || round(v.horas) || 'h e precisa do seu aval.',
           v.id::text || ':d' || v.degrau
      from vencidos v
    on conflict (chave) do nothing
    returning 1
  )
  select count(*) into v_novos from inseridas;
  return v_novos;
end $$;

-- lista as pendências abertas de um papel, com os dados da proposta
create or replace function notificacoes_abertas(p_tenant uuid, p_papel text)
returns table (id uuid, proposta_id uuid, degrau int, urgencia text, titulo text, corpo text,
               criada_em timestamptz, cliente text, valor numeric, desconto_pedido numeric,
               desconto_maximo numeric, familia_produto text, horas_parada numeric)
language sql stable as $$
  with abertas as (
    select n.*, row_number() over (partition by n.proposta_id order by n.degrau desc) as nivel
      from notificacoes n
      join propostas pp on pp.id = n.proposta_id
     where n.tenant_id = p_tenant
       and n.papel_destino = p_papel
       and n.lida_em is null
       and pp.status = 'aguardando'
  )
  select n.id, n.proposta_id, n.degrau, n.urgencia, n.titulo, n.corpo, n.criada_em,
         coalesce(c.nome, 'sem cliente') as cliente,
         p.valor, p.desconto_pedido, r.desconto_maximo, p.familia_produto,
         round(extract(epoch from (now() - p.criado_em)) / 3600.0, 1) as horas_parada
    from abertas n
    join propostas p on p.id = n.proposta_id
    left join clientes c on c.id = p.cliente_id
    left join regras r on r.id = p.regra_id
   where n.nivel = 1
   order by case n.urgencia when 'critica' then 0 when 'alta' then 1 else 2 end, n.criada_em;
$$;

create or replace function marcar_notificacao_lida(p_id uuid)
returns boolean language sql as $$
  update notificacoes set lida_em = now() where id = p_id and lida_em is null
  returning true;
$$;

-- ============ semeadura da política ============
insert into alerta_politica (tenant_id, degrau, horas_limite, versao)
select t.id, d.degrau, d.horas, 1
  from tenants t
  cross join (values (1, 2.0), (2, 8.0), (3, 24.0)) as d(degrau, horas)
on conflict (tenant_id, degrau, versao) do nothing;
