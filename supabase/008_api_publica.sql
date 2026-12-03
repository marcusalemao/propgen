-- 008_api_publica.sql
-- Enquanto o Worker não sobe, a API pública do protótipo roda numa função Base44.
-- Ela precisa das mesmas permissões que a chave de serviço dava ao Worker:
--   * as funções de negócio passam a rodar como donas (security definer);
--   * leitura das tabelas do demo é liberada para a chave anon (dados fictícios);
--   * escrita só onde o app escreve: proposta, aprovação e log de IA.
-- Em produção isso volta a ficar atrás do Worker, com chave de serviço.

alter function decidir_desconto(uuid, text, numeric, numeric) security definer;
alter function decidir_desconto(uuid, text, numeric, numeric) set search_path = public;
alter function buscar_chunks(uuid, text, vector, int) security definer;
alter function buscar_chunks(uuid, text, vector, int) set search_path = public;
alter function registrar_auditoria(uuid, uuid, text, text, text, jsonb, int) security definer;
alter function registrar_auditoria(uuid, uuid, text, text, text, jsonb, int) set search_path = public;
alter function notificacoes_abertas(uuid, text) security definer;
alter function notificacoes_abertas(uuid, text) set search_path = public;
alter function marcar_notificacao_lida(uuid) security definer;
alter function marcar_notificacao_lida(uuid) set search_path = public;
alter function escalar_pendencias(uuid) security definer;
alter function escalar_pendencias(uuid) set search_path = public;

do $$
declare
  t text;
begin
  foreach t in array array['tenants','perfis','docs','chunks','regras','clientes','propostas','aprovacoes',
                            'auditoria','ai_runs','eval_runs','eval_cases','alerta_politica','notificacoes',
                            'regra_eventos']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists demo_leitura on %I', t);
    execute format('create policy demo_leitura on %I for select to anon, authenticated using (true)', t);
  end loop;
end $$;

-- escrita: só as três tabelas em que o fluxo grava direto
drop policy if exists demo_escrita on propostas;
create policy demo_escrita on propostas for insert to anon, authenticated with check (true);
drop policy if exists demo_atualiza on propostas;
create policy demo_atualiza on propostas for update to anon, authenticated using (true) with check (true);

drop policy if exists demo_escrita on aprovacoes;
create policy demo_escrita on aprovacoes for insert to anon, authenticated with check (true);

drop policy if exists demo_escrita on ai_runs;
create policy demo_escrita on ai_runs for insert to anon, authenticated with check (true);
