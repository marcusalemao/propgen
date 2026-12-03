# Publicar o PropGen (2 minutos, sem alema.io)

O endereço final é `propgen-api.SEUSUBDOMINIO.workers.dev`. Nada aponta para alema.io.
Qualquer pessoa do grupo pode rodar isso na própria conta gratuita da Cloudflare.

## 1. Banco (Supabase, conta de quem for hospedar)

Projeto novo, plano gratuito serve para o demo. No SQL Editor, rodar nesta ordem:

1. `supabase/001_schema.sql`
2. `supabase/003_funcoes_busca_auditoria.sql`
3. `supabase/002_seed.sql`

Depois, em Settings → API, copiar a **service_role key** e a **Project URL**.

## 2. Worker

```bash
cd worker
npm i
npx wrangler login                    # abre o navegador na conta de quem hospeda
npx wrangler secret put SUPABASE_URL          # cole a Project URL
npx wrangler secret put SUPABASE_SERVICE_KEY  # cole a service_role key
npx wrangler secret put GEMINI_API_KEY        # chave do Google AI Studio
npx wrangler deploy
```

O `wrangler deploy` imprime a URL `https://propgen-api.<subdominio>.workers.dev`.

## 3. Teste

```bash
curl -X POST https://propgen-api.<subdominio>.workers.dev/caso \
  -H 'content-type: application/json' \
  -d '{"texto":"A Vitalis Saúde, 1.200 vidas, quer renovar no Plano Plus. Valor anual de R$ 1.440.000 e estão pedindo 18% de desconto."}'
```

Esperado: `decisao.permitido = false`, `desconto_maximo = 12`, `papel_aprovador = diretor`, e citações com a cláusula 4.2.

## 4. Apontar o app

No app, a única coisa a trocar é a base da API: `https://propgen-api.<subdominio>.workers.dev`.
A origem permitida está em `worker/wrangler.toml` na variável `ALLOWED_ORIGIN`; ajustar para a URL do app.

## Sem a Cloudflare

O Worker roda em qualquer lugar que execute TypeScript com `fetch` (Deno Deploy, Vercel, Node 20).
As únicas dependências são: Supabase (REST), Gemini (HTTP) e um gerador de embedding de 1024 dimensões.

## 5. Alertas de urgência (push no celular)

O alerta nasce no banco: a função `escalar_pendencias` cria a notificação quando a proposta passa do
teto e fica parada (2h → quem assina, 8h → um papel acima, 24h → RevOps). O Worker dispara o push
para quem assinou o app no celular. Sem as chaves abaixo, nada quebra: o aviso continua no sino.

```bash
cd worker
npx web-push generate-vapid-keys      # ou gere um par P-256 e exporte a pública em base64url
npx wrangler secret put VAPID_PUBLIC_KEY     # chave pública (vai para o navegador)
npx wrangler secret put VAPID_PRIVATE_KEY    # chave privada (só no Worker)
npx wrangler secret put VAPID_SUBJECT        # mailto:seu@email
npx wrangler deploy
```

O `wrangler.toml` já traz o cron de 10 em 10 minutos:

```toml
[triggers]
crons = ["*/10 * * * *"]
```

Disparo manual, útil em demonstração:

```bash
curl -X POST https://propgen-api.<subdominio>.workers.dev/alertas/disparar
```

### Instalar o app no celular

- **Android (Chrome):** abrir o site → menu ⋮ → *Instalar app*. Depois, no sino → *Ativar alertas no celular*.
- **iPhone (Safari 16.4+):** Compartilhar → *Adicionar à Tela de Início*, e abrir pelo ícone. O push do iOS
  só funciona com o app instalado; no navegador a opção nem aparece.
- A assinatura fica em `push_subs`. Endpoint que devolve 404/410 é removido sozinho no disparo seguinte.

## 6. Criar regra pela tela (e o interpretador em linguagem humana)

A tela de admin cria regra de verdade: a pessoa escreve a política como falaria ("caminhões 14%, acima de
700 mil é o diretor"), a IA preenche os campos e o banco grava a versão nova. A versão anterior não é
editada: ela ganha `vigencia_fim` na véspera e continua na trilha (`regra_eventos`).

Três peças:

1. **Postgres** — `criar_regra()` é a única porta de escrita em `regras`. Valida teto (0 a 60), alçada,
   papel, documento existente e impede versão que comece antes da atual. `simular_regra()` responde o que
   a regra vigente faria com um valor e um desconto, sem gravar nada.
2. **Função `propgenRegras`** (Base44, `functions/propgenRegras.ts`) — lê a frase com o Gemini, preenche os
   campos e chama as funções do banco. A chave de IA fica no servidor; o navegador nunca a vê.
   Ações: `interpretar`, `criar`, `simular`, `listar`.
3. **Site** — cartão "Criar uma regra" na aba de papéis do admin.

Enquanto o Worker não estiver publicado, é essa função que o site chama. Para produção, o caminho é a
mesma lógica no Worker, atrás de login: hoje `criar_regra` está liberada para a chave anon porque os dados
são fictícios e o protótipo precisa funcionar no link público.

## 7. API pública enquanto o Worker não sobe

O site publicado precisa de uma API de verdade: criar proposta, ler caso, aprovar e escrever trilha são
escritas no banco. Como o Worker ainda não foi publicado (falta o token da Cloudflare com Workers Scripts),
a mesma API roda numa **função Base44** (`functions/propgenApi.ts`):

- `POST /caso`, `POST /proposta`, `POST /aprovacao`, `POST /notificacoes/lida`
- `GET /propostas`, `GET /painel`, `GET /auditoria/:id`, `GET /notificacoes`

O site chama essa função (o caminho da API vai em `?p=/rota`, porque a função não recebe subcaminho). A
lógica é a mesma do Worker: o modelo lê o caso, `decidir_desconto` decide no Postgres, `registrar_auditoria`
grava o hash. A diferença é a credencial: aqui é a chave pública do projeto, e as permissões do demo estão
nas funções do Postgres (`security definer`, ver `supabase/008_api_publica.sql`), não numa chave de serviço.

Telas de governança (admin, custos, evals e busca do RAG) ainda vêm da fotografia do banco de 02/12 e a
tela avisa isso no rodapé. Quando o Worker subir, `?api=https://...` passa tudo para ele sem mexer no site.

`decidir_desconto` resolve o nome da linha: "caminhões basculantes" cai em Caminhões antes de comparar teto.
