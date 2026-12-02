-- PropGen P0 — schema
-- Rodar no SQL editor do Supabase (ou via psql com a connection string).
-- Depende de: extensão pgvector.

create extension if not exists vector;
create extension if not exists pgcrypto;

-- ============ identidade ============
create table if not exists tenants (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  created_at timestamptz not null default now()
);

create table if not exists perfis (
  id uuid primary key references auth.users on delete cascade,
  tenant_id uuid not null references tenants,
  nome text not null,
  papel text not null check (papel in ('vendedor','gestor','diretor','revops')),
  created_at timestamptz not null default now()
);

-- ============ base de conhecimento com vigência ============
create table if not exists docs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants,
  titulo text not null,
  categoria text,
  dono text,
  versao int not null default 1,
  vigencia_inicio date not null,
  vigencia_fim date,
  status text not null default 'rascunho' check (status in ('rascunho','ativo','aposentado')),
  publicado_em timestamptz,
  -- regra de negócio no banco, não na interface
  constraint doc_publicavel check (status <> 'ativo' or (dono is not null and vigencia_inicio is not null))
);

create table if not exists chunks (
  id bigserial primary key,
  doc_id uuid not null references docs on delete cascade,
  tenant_id uuid not null references tenants,
  ordem int not null default 0,
  texto text not null,
  tsv tsvector generated always as (to_tsvector('portuguese', texto)) stored,
  embedding vector(1024),
  vigencia_fim date
);
create index if not exists chunks_tsv_idx on chunks using gin (tsv);
create index if not exists chunks_vec_idx on chunks using ivfflat (embedding vector_cosine_ops) with (lists = 100);

-- ============ regras versionadas ============
create table if not exists regras (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants,
  familia_produto text not null,
  desconto_maximo numeric(5,2) not null,
  alcada_valor numeric(14,2) not null,
  papel_aprovador text not null check (papel_aprovador in ('vendedor','gestor','diretor','revops')),
  doc_id uuid references docs,
  versao int not null default 1,
  vigencia_inicio date not null,
  vigencia_fim date,
  created_at timestamptz not null default now()
);
create index if not exists regras_lookup_idx on regras (tenant_id, familia_produto, vigencia_inicio desc);

-- ============ operação ============
create table if not exists clientes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants,
  nome text not null,
  vidas int,
  categoria text default 'lead',
  created_at timestamptz not null default now()
);

create table if not exists propostas (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants,
  cliente_id uuid references clientes,
  dono_id uuid references perfis,
  familia_produto text not null,
  valor numeric(14,2) not null,
  desconto_pedido numeric(5,2) not null,
  desconto_aplicado numeric(5,2),
  status text not null default 'rascunho'
    check (status in ('rascunho','aguardando','aprovada','recusada','enviada')),
  regra_id uuid references regras,
  regra_versao int,
  criado_em timestamptz not null default now(),
  decidido_em timestamptz
);

create table if not exists aprovacoes (
  id uuid primary key default gen_random_uuid(),
  proposta_id uuid not null references propostas on delete cascade,
  aprovador_id uuid references perfis,
  aprovador_papel text not null,
  acao text not null check (acao in ('aprovou','ajustou','recusou')),
  justificativa text,
  decidido_em timestamptz not null default now()
);

-- ============ auditoria append-only ============
create table if not exists auditoria (
  id bigserial primary key,
  tenant_id uuid not null references tenants,
  proposta_id uuid references propostas,
  ator_tipo text not null check (ator_tipo in ('ia','regra','humano')),
  ator_nome text,
  acao text not null,
  detalhe jsonb not null default '{}'::jsonb,
  regra_versao int,
  criado_em timestamptz not null default now(),
  hash_anterior text,
  hash text not null
);
revoke update, delete on auditoria from authenticated, anon;

-- ============ custo e qualidade da IA ============
create table if not exists ai_runs (
  id bigserial primary key,
  tenant_id uuid not null references tenants,
  tipo text not null,
  modelo text,
  tokens_in int default 0,
  tokens_out int default 0,
  custo_usd numeric(10,6) default 0,
  latencia_ms int default 0,
  ok boolean default true,
  criado_em timestamptz not null default now()
);

create table if not exists eval_runs (
  id bigserial primary key,
  tenant_id uuid not null references tenants,
  acuracia numeric(5,2),
  pct_com_fonte numeric(5,2),
  docs_vencidos_citados int default 0,
  p95_ms int,
  custo_por_proposta numeric(10,4),
  criado_em timestamptz not null default now()
);

-- ============ a função que decide (nunca a LLM) ============
create or replace function decidir_desconto(
  p_tenant uuid, p_familia text, p_desconto numeric, p_valor numeric
) returns table (
  permitido boolean, desconto_maximo numeric, papel_aprovador text,
  regra_id uuid, regra_versao int, doc_titulo text, vigencia_fim date
) language sql stable as $$
  select
    (p_desconto <= r.desconto_maximo) as permitido,
    r.desconto_maximo,
    r.papel_aprovador,
    r.id,
    r.versao,
    d.titulo,
    d.vigencia_fim
  from regras r
  left join docs d on d.id = r.doc_id
  where r.tenant_id = p_tenant
    and r.familia_produto = p_familia
    and current_date >= r.vigencia_inicio
    and (r.vigencia_fim is null or current_date <= r.vigencia_fim)
  order by r.versao desc
  limit 1;
$$;

-- ============ RLS mínima ============
alter table propostas   enable row level security;
alter table aprovacoes  enable row level security;
alter table auditoria   enable row level security;
alter table docs        enable row level security;
alter table regras      enable row level security;

create policy propostas_leitura on propostas for select using (
  tenant_id = (select tenant_id from perfis where id = auth.uid())
);
create policy auditoria_leitura on auditoria for select using (
  tenant_id = (select tenant_id from perfis where id = auth.uid())
);
create policy docs_leitura on docs for select using (
  tenant_id = (select tenant_id from perfis where id = auth.uid())
);
create policy regras_leitura on regras for select using (
  tenant_id = (select tenant_id from perfis where id = auth.uid())
);
-- escrita de propostas e auditoria só pelo Worker (service role), nunca pelo cliente
