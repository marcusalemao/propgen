-- 007_criar_regra.sql
-- Criar uma regra é abrir uma versão nova, nunca editar a antiga.
-- A função abaixo é a única porta de escrita em `regras`: valida, fecha a versão
-- anterior na véspera e registra o evento em `regra_eventos`.

create table if not exists regra_eventos (
  id bigserial primary key,
  tenant_id uuid not null references tenants,
  regra_id uuid references regras,
  familia_produto text not null,
  versao int not null,
  acao text not null,                 -- criada | substituida
  autor text,
  origem text,                        -- formulario | interpretador
  texto_origem text,                  -- o que a pessoa escreveu, quando veio do interpretador
  criado_em timestamptz not null default now()
);
create index if not exists regra_eventos_idx on regra_eventos (tenant_id, criado_em desc);

create or replace function criar_regra(
  p_tenant uuid,
  p_familia text,
  p_desconto numeric,
  p_alcada numeric,
  p_papel text,
  p_doc uuid default null,
  p_inicio date default current_date,
  p_fim date default null,
  p_autor text default null,
  p_origem text default 'formulario',
  p_texto_origem text default null
) returns jsonb
language plpgsql
as $$
declare
  v_atual regras;
  v_versao int;
  v_nova regras;
begin
  if p_familia is null or btrim(p_familia) = '' then
    raise exception 'informe a linha de produto';
  end if;
  if p_desconto is null or p_desconto < 0 or p_desconto > 60 then
    raise exception 'o teto de desconto precisa estar entre 0 e 60 por cento';
  end if;
  if p_alcada is null or p_alcada <= 0 then
    raise exception 'a alçada precisa ser maior que zero';
  end if;
  if p_papel not in ('vendedor','gestor','diretor','revops') then
    raise exception 'papel aprovador inválido: %', p_papel;
  end if;
  if p_inicio is null then
    raise exception 'informe o início da vigência';
  end if;
  if p_fim is not null and p_fim < p_inicio then
    raise exception 'a vigência termina antes de começar';
  end if;
  if p_doc is not null and not exists (select 1 from docs where id = p_doc and tenant_id = p_tenant) then
    raise exception 'documento de origem não encontrado neste tenant';
  end if;

  select * into v_atual
  from regras
  where tenant_id = p_tenant and familia_produto = p_familia
  order by versao desc limit 1;

  if v_atual.id is not null and p_inicio <= v_atual.vigencia_inicio then
    raise exception 'a versão nova (v%) precisa começar depois da atual (v%, desde %)',
      v_atual.versao + 1, v_atual.versao, v_atual.vigencia_inicio;
  end if;

  v_versao := coalesce(v_atual.versao, 0) + 1;

  -- a versão anterior deixa de valer na véspera da nova: não é apagada nem editada
  if v_atual.id is not null then
    update regras
       set vigencia_fim = p_inicio - 1
     where id = v_atual.id
       and (vigencia_fim is null or vigencia_fim >= p_inicio);

    insert into regra_eventos (tenant_id, regra_id, familia_produto, versao, acao, autor, origem, texto_origem)
    values (p_tenant, v_atual.id, p_familia, v_atual.versao, 'substituida', p_autor, p_origem, p_texto_origem);
  end if;

  insert into regras (tenant_id, familia_produto, desconto_maximo, alcada_valor, papel_aprovador, doc_id, versao, vigencia_inicio, vigencia_fim)
  values (p_tenant, p_familia, p_desconto, p_alcada, p_papel, p_doc, v_versao, p_inicio, p_fim)
  returning * into v_nova;

  insert into regra_eventos (tenant_id, regra_id, familia_produto, versao, acao, autor, origem, texto_origem)
  values (p_tenant, v_nova.id, p_familia, v_versao, 'criada', p_autor, p_origem, p_texto_origem);

  return jsonb_build_object(
    'id', v_nova.id,
    'familia_produto', v_nova.familia_produto,
    'desconto_maximo', v_nova.desconto_maximo,
    'alcada_valor', v_nova.alcada_valor,
    'papel_aprovador', v_nova.papel_aprovador,
    'versao', v_nova.versao,
    'vigencia_inicio', v_nova.vigencia_inicio,
    'vigencia_fim', v_nova.vigencia_fim,
    'substituiu_versao', case when v_atual.id is null then null else v_atual.versao end,
    'substituiu_ate', case when v_atual.id is null then null else p_inicio - 1 end
  );
end $$;

-- o teste que prova que a regra nova muda a decisão da próxima proposta
create or replace function simular_regra(
  p_tenant uuid, p_familia text, p_valor numeric, p_desconto numeric
) returns jsonb
language plpgsql
as $$
declare
  v_regra regras;
  v_permitido boolean;
  v_papel text;
begin
  select * into v_regra from regras
   where tenant_id = p_tenant and familia_produto = p_familia
     and vigencia_inicio <= current_date and (vigencia_fim is null or vigencia_fim >= current_date)
   order by versao desc limit 1;

  if v_regra.id is null then
    return jsonb_build_object('erro', 'nenhuma regra vigente para esta linha');
  end if;

  v_permitido := p_desconto <= v_regra.desconto_maximo;
  v_papel := case when p_valor > v_regra.alcada_valor then 'diretor' else v_regra.papel_aprovador end;

  return jsonb_build_object(
    'permitido', v_permitido,
    'regra_versao', v_regra.versao,
    'desconto_maximo', v_regra.desconto_maximo,
    'alcada_valor', v_regra.alcada_valor,
    'papel_aprovador', case when v_permitido then 'regra' else v_papel end,
    'excedente_pct', greatest(0, p_desconto - v_regra.desconto_maximo),
    'valor_em_risco', round(p_valor * greatest(0, p_desconto - v_regra.desconto_maximo) / 100, 2)
  );
end $$;
