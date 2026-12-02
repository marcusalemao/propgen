-- PropGen P0 — busca híbrida com filtro de vigência
-- Regra dura: documento vencido nunca entra no resultado.

create or replace function buscar_chunks(
  p_tenant uuid,
  p_query text,
  p_embedding vector(1024),
  p_limit int default 8
) returns table (
  chunk_id bigint, doc_id uuid, doc_titulo text, texto text,
  score real, vigencia_fim date
) language sql stable as $$
  with base as (
    select c.id as chunk_id, c.doc_id, d.titulo as doc_titulo, c.texto,
           c.vigencia_fim,
           (0.6 * ts_rank(c.tsv, plainto_tsquery('portuguese', p_query))
            + 0.4 * coalesce(1 - (c.embedding <=> p_embedding), 0))::real as score
    from chunks c
    join docs d on d.id = c.doc_id
    where c.tenant_id = p_tenant
      and d.status = 'ativo'
      and (d.vigencia_fim is null or current_date <= d.vigencia_fim)
      and (c.vigencia_fim is null or current_date <= c.vigencia_fim)
  )
  select base.chunk_id, base.doc_id, base.doc_titulo, base.texto,
         base.score, base.vigencia_fim
  from base
  where base.score > 0.02
  order by base.score desc
  limit p_limit;
$$;

-- Grava um evento de auditoria encadeado. Chamada só pelo Worker (service role).
create or replace function registrar_auditoria(
  p_tenant uuid, p_proposta uuid, p_ator_tipo text, p_ator_nome text,
  p_acao text, p_detalhe jsonb, p_regra_versao int
) returns text language plpgsql as $$
declare v_anterior text; v_hash text;
begin
  select hash into v_anterior from auditoria
   where tenant_id = p_tenant order by id desc limit 1;

  v_hash := encode(sha256(convert_to(coalesce(v_anterior,'genesis') || p_ator_tipo || p_acao || p_detalhe::text, 'UTF8')), 'hex');

  insert into auditoria (tenant_id, proposta_id, ator_tipo, ator_nome, acao, detalhe, regra_versao, hash_anterior, hash)
  values (p_tenant, p_proposta, p_ator_tipo, p_ator_nome, p_acao, p_detalhe, p_regra_versao, v_anterior, v_hash);

  return v_hash;
end $$;
