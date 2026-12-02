# Deploying the PropGen Worker / Publicando o Worker do PropGen

The API (`worker/src/index.ts`) runs on Cloudflare Workers. Deploy is automatic: every push to `main` that changes `worker/` triggers `.github/workflows/deploy-worker.yml`, which runs `wrangler deploy`.
This guide is for whoever hosts the project. It covers a free Cloudflare account, the token, the five secrets, `ALLOWED_ORIGIN` and the front-end URL.

> **No token, no API.** The Worker is only published by the GitHub Action, and the Action cannot authenticate without `CLOUDFLARE_API_TOKEN` (plus `CLOUDFLARE_ACCOUNT_ID`). If those two repository secrets are missing, the workflow stops at the "Conferir credenciais" step and **the API does not come up** — the site opens, but every screen shows "API fora do ar". There is no secret value written in this repository, by design.

## The five secrets at a glance

| # | Name | Where it lives | What it is |
|---|------|----------------|------------|
| 1 | `CLOUDFLARE_API_TOKEN` | GitHub → Settings → Secrets and variables → Actions | Token with **Workers Scripts:Edit** (used by the Action to deploy) |
| 2 | `CLOUDFLARE_ACCOUNT_ID` | GitHub → Settings → Secrets and variables → Actions | Your Cloudflare account ID |
| 3 | `SUPABASE_URL` | Cloudflare Worker secret (`wrangler secret put`) | `https://<project-ref>.supabase.co` |
| 4 | `SUPABASE_SERVICE_KEY` | Cloudflare Worker secret (`wrangler secret put`) | Supabase `service_role` key — server only |
| 5 | `GEMINI_API_KEY` | Cloudflare Worker secret (`wrangler secret put`) | Google AI Studio key |

Secrets 1–2 are consumed at deploy time. Secrets 3–5 are consumed at runtime by the Worker and are **not** touched by `wrangler deploy`.

---

## 1. Create a free Cloudflare account

1. Go to <https://dash.cloudflare.com/sign-up> and sign up (e-mail + password). The free plan needs no credit card.
2. The Workers free plan covers 100,000 requests/day and includes the Workers AI binding used for embeddings (`[ai] binding = "AI"` in `wrangler.toml`). If that binding is unavailable, the code falls back to Gemini embeddings automatically.
3. Copy your **Account ID**: Workers & Pages → right sidebar → *Account ID*, or the `dash.cloudflare.com/<account_id>` segment in the URL. This is secret #2.

## 2. Create the API token with Workers Scripts:Edit

1. Cloudflare dashboard → **My Profile** → **API Tokens** → **Create Token**.
2. Easiest path: use the **"Edit Cloudflare Workers"** template, which already grants *Workers Scripts:Edit*.
3. Or build a custom token:
   - **Permissions**: `Account` → `Workers Scripts` → `Edit`
   - **Account Resources**: `Include` → your account
   - No zone/DNS permission is needed (the Worker is served on `workers.dev`, not on a custom domain).
4. **Continue → Create Token** and copy the value **now** — Cloudflare shows it only once. Store it in a password manager. This is secret #1.

## 3. Register the two repository secrets (deploy)

In GitHub: **Settings → Secrets and variables → Actions → New repository secret**

| Name | Value |
|------|-------|
| `CLOUDFLARE_API_TOKEN` | the token from step 2 |
| `CLOUDFLARE_ACCOUNT_ID` | the account ID from step 1 |

The workflow reads them as `${{ secrets.CLOUDFLARE_API_TOKEN }}` / `${{ secrets.CLOUDFLARE_ACCOUNT_ID }}` and never prints them.

## 4. Register the three Worker secrets (runtime)

These live encrypted inside Cloudflare, never in the repository. Run once, from `worker/`, on a machine where you can open a browser:

```bash
cd worker
npm install                # once
npx wrangler login         # opens the browser on your Cloudflare account
npx wrangler secret put SUPABASE_URL          # paste https://<project-ref>.supabase.co
npx wrangler secret put SUPABASE_SERVICE_KEY  # paste the Supabase service_role key
npx wrangler secret put GEMINI_API_KEY        # paste the Google AI Studio key
```

- Each command prompts for the value; it is stored encrypted by Cloudflare and never written to disk or to the repo. `.dev.vars` (local dev only) is in `.gitignore`.
- `secret put` creates the Worker script on first use and the values **survive every later deploy** — the Action does not overwrite them.
- `SUPABASE_SERVICE_KEY` is the `service_role` key: it bypasses row-level security. It belongs only in the Worker, **never** in `web/` (the site is public).
- Database first: run `supabase/001_schema.sql`, `supabase/003_funcoes_busca_auditoria.sql`, `supabase/002_seed.sql` in the Supabase SQL Editor before testing.

## 5. Point `ALLOWED_ORIGIN` to the GitHub Pages URL

The Worker only answers CORS for one origin. It is a plain `[vars]` entry in `worker/wrangler.toml` (not a secret):

```toml
[vars]
ALLOWED_ORIGIN = "https://marcusalemao.github.io"
```

- A CORS origin is **scheme + host + port only** — no path, no trailing slash. The site is published at `https://marcusalemao.github.io/propgen`, but the origin to allow is `https://marcusalemao.github.io`.
- The code uses a single value (`const origin = env.ALLOWED_ORIGIN || "*"`), so set the origin the front actually runs on. If you serve the site from a custom domain, use that origin instead.
- Changing this file is a change inside `worker/`, so committing it triggers a new deploy automatically.

## 6. How the automatic deploy works

- **Trigger**: push/merge to `main` touching anything in `worker/**`. The workflow runs `npm ci` → `wrangler deploy --dry-run` (bundle check) → `wrangler deploy`.
- **Manual run**: Actions → *Deploy Worker (Cloudflare)* → **Run workflow** (`workflow_dispatch`).
- **Token scope**: adding or editing this workflow file with a personal access token requires the `workflow` scope; without it GitHub rejects the push (`refusing to allow an OAuth App to create or update workflow ... without workflow scope`). Pushing the rest of the code is not affected.
- **Local fallback** (same account): `cd worker && npx wrangler deploy` after `npx wrangler login`.
- **URL**: `wrangler` prints `https://propgen-api.<your-subdomain>.workers.dev`; the same URL appears in the job summary.

## 7. Point the front end at the Worker

In `web/index.html` (around line 520) there is a single constant:

```js
const PROPGEN_API_PADRAO = 'https://propgen-api.<your-subdomain>.workers.dev';
```

- No trailing slash.
- Temporary overrides still work, in this order: `?api=https://...` in the URL, then `localStorage.setItem('propgen_api', 'https://...')`.
- Commit and push: `web/` is served by GitHub Pages and does not trigger the Worker workflow.

## 8. Smoke test

```bash
curl -s https://propgen-api.<your-subdomain>.workers.dev/painel

curl -s -X POST https://propgen-api.<your-subdomain>.workers.dev/caso \
  -H 'content-type: application/json' \
  -d '{"texto":"A Vitalis Saúde, 1.200 vidas, quer renovar no Plano Plus. Valor anual de R$ 1.440.000 e estão pedindo 18% de desconto."}'
```

Expected: `/painel` returns totals; `/caso` returns `decisao.permitido = false`, `desconto_maximo = 12`, `papel_aprovador = diretor` and citations from clause 4.2. Other routes: `GET /propostas`, `GET /custos`, `GET /evals`, `GET /rag`, `GET /admin`, `POST /proposta`, `POST /aprovacao`, `GET /auditoria/<id>`.

## 9. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Action fails: "CLOUDFLARE_API_TOKEN ausente" | Repository secret not created | Step 3 |
| `Authentication error [code: 10000]` | Token revoked, mistyped or missing *Workers Scripts:Edit* | Recreate the token (step 2), update the secret |
| "Could not determine account id" / account not found | `CLOUDFLARE_ACCOUNT_ID` wrong | Copy it again from the dashboard (step 1) |
| Site opens but shows "API fora do ar"; browser console has a CORS error | `ALLOWED_ORIGIN` ≠ Pages origin | Fix step 5 and redeploy |
| `500 supabase ... → 401` | `SUPABASE_SERVICE_KEY` missing or wrong | Step 4 |
| `500 gemini 400/403` | `GEMINI_API_KEY` missing, invalid or out of quota | Step 4 |
| `/caso` answers but with no citations | RAG tables not seeded | Run the SQL scripts (step 4) |

## 10. Security notes

- No secret value is committed: two live in GitHub Actions secrets, three in Cloudflare's encrypted store. `.gitignore` blocks `.dev.vars`, `.env*`, `.dbpass`, `.publishable`, `*.pem`, `*.key`.
- Rotation: Cloudflare token → *Roll*/*Recreate* in API Tokens, then update the GitHub secret; Worker secrets → run `wrangler secret put` again; leaked `service_role` key → rotate it in Supabase immediately.
- Never put `SUPABASE_SERVICE_KEY` in `web/`: the page is public.

---

# Publicando o Worker do PropGen

A API (`worker/src/index.ts`) roda na Cloudflare Workers. O deploy é automático: todo push na `main` que altere `worker/` dispara `.github/workflows/deploy-worker.yml`, que executa `wrangler deploy`.
Este guia é para quem for hospedar. Cobre conta gratuita na Cloudflare, token, os cinco segredos, o `ALLOWED_ORIGIN` e a URL do front.

> **Sem token, a API não sobe.** O Worker só é publicado pela Action do GitHub, e a Action não autentica sem `CLOUDFLARE_API_TOKEN` (e `CLOUDFLARE_ACCOUNT_ID`). Se esses dois segredos do repositório não existirem, o workflow para na etapa "Conferir credenciais" e **a API não sobe** — o site abre, mas todas as telas mostram "API fora do ar". Nenhum valor de segredo está escrito neste repositório, de propósito.

## Os cinco segredos de uma vez

| # | Nome | Onde fica | O que é |
|---|------|-----------|---------|
| 1 | `CLOUDFLARE_API_TOKEN` | GitHub → Settings → Secrets and variables → Actions | Token com **Workers Scripts:Edit** (usado pela Action para publicar) |
| 2 | `CLOUDFLARE_ACCOUNT_ID` | GitHub → Settings → Secrets and variables → Actions | ID da sua conta Cloudflare |
| 3 | `SUPABASE_URL` | Segredo do Worker (`wrangler secret put`) | `https://<ref-do-projeto>.supabase.co` |
| 4 | `SUPABASE_SERVICE_KEY` | Segredo do Worker (`wrangler secret put`) | chave `service_role` do Supabase — só no servidor |
| 5 | `GEMINI_API_KEY` | Segredo do Worker (`wrangler secret put`) | chave do Google AI Studio |

Os segredos 1–2 são usados no momento do deploy. Os segredos 3–5 são usados em tempo de execução pelo Worker e **não** são alterados pelo `wrangler deploy`.

## 1. Criar uma conta gratuita na Cloudflare

1. Acesse <https://dash.cloudflare.com/sign-up> e crie a conta (e-mail + senha). O plano gratuito não pede cartão.
2. O plano gratuito de Workers cobre 100.000 requisições/dia e inclui o binding de Workers AI usado nos embeddings (`[ai] binding = "AI"` no `wrangler.toml`). Se esse binding não estiver disponível, o código cai automaticamente para os embeddings do Gemini.
3. Copie o **Account ID**: Workers & Pages → barra lateral direita → *Account ID*, ou o trecho `dash.cloudflare.com/<account_id>` na URL. É o segredo #2.

## 2. Criar o token de API com Workers Scripts:Edit

1. Dashboard da Cloudflare → **My Profile** → **API Tokens** → **Create Token**.
2. Caminho mais curto: usar o template **"Edit Cloudflare Workers"**, que já concede *Workers Scripts:Edit*.
3. Ou montar um token customizado:
   - **Permissions**: `Account` → `Workers Scripts` → `Edit`
   - **Account Resources**: `Include` → a sua conta
   - Nenhuma permissão de zona/DNS é necessária (o Worker é servido em `workers.dev`, não em domínio próprio).
4. **Continue → Create Token** e copie o valor **agora** — a Cloudflare mostra uma única vez. Guarde num gerenciador de senhas. É o segredo #1.

## 3. Cadastrar os dois segredos do repositório (deploy)

No GitHub: **Settings → Secrets and variables → Actions → New repository secret**

| Nome | Valor |
|------|-------|
| `CLOUDFLARE_API_TOKEN` | o token do passo 2 |
| `CLOUDFLARE_ACCOUNT_ID` | o account ID do passo 1 |

O workflow lê esses valores como `${{ secrets.CLOUDFLARE_API_TOKEN }}` / `${{ secrets.CLOUDFLARE_ACCOUNT_ID }}` e nunca os imprime.

## 4. Cadastrar os três segredos do Worker (runtime)

Eles ficam criptografados dentro da Cloudflare, nunca no repositório. Rode uma vez, dentro de `worker/`, numa máquina em que você consiga abrir o navegador:

```bash
cd worker
npm install                # uma vez
npx wrangler login         # abre o navegador na sua conta Cloudflare
npx wrangler secret put SUPABASE_URL          # cole https://<ref-do-projeto>.supabase.co
npx wrangler secret put SUPABASE_SERVICE_KEY  # cole a service_role key do Supabase
npx wrangler secret put GEMINI_API_KEY        # cole a chave do Google AI Studio
```

- Cada comando pede o valor; ele é guardado criptografado pela Cloudflare e não vai para disco nem para o repositório. O `.dev.vars` (só desenvolvimento local) está no `.gitignore`.
- O `secret put` cria o script do Worker no primeiro uso e os valores **sobrevivem a todos os deploys seguintes** — a Action não os sobrescreve.
- `SUPABASE_SERVICE_KEY` é a chave `service_role`: ela ignora o row-level security. Só pode existir no Worker, **nunca** em `web/` (o site é público).
- Banco primeiro: rode `supabase/001_schema.sql`, `supabase/003_funcoes_busca_auditoria.sql` e `supabase/002_seed.sql` no SQL Editor do Supabase antes de testar.

## 5. Apontar o `ALLOWED_ORIGIN` para a URL do GitHub Pages

O Worker só libera CORS para uma origem. Ela é uma entrada comum de `[vars]` no `worker/wrangler.toml` (não é segredo):

```toml
[vars]
ALLOWED_ORIGIN = "https://marcusalemao.github.io"
```

- Origem de CORS é **esquema + host + porta**, sem caminho e sem barra no fim. O site é publicado em `https://marcusalemao.github.io/propgen`, mas a origem a liberar é `https://marcusalemao.github.io`.
- O código usa um valor único (`const origin = env.ALLOWED_ORIGIN || "*"`), então coloque a origem em que o front realmente roda. Se o site for servido em domínio próprio, use essa origem.
- Alterar esse arquivo é uma mudança dentro de `worker/`, então o commit dispara um novo deploy automaticamente.

## 6. Como o deploy automático funciona

- **Gatilho**: push/merge na `main` que altere algo em `worker/**`. O workflow roda `npm ci` → `wrangler deploy --dry-run` (conferência do bundle) → `wrangler deploy`.
- **Execução manual**: Actions → *Deploy Worker (Cloudflare)* → **Run workflow** (`workflow_dispatch`).
- **Escopo do token**: adicionar ou editar este arquivo de workflow com um personal access token exige o escopo `workflow`; sem ele o GitHub recusa o push (`refusing to allow an OAuth App to create or update workflow ... without workflow scope`). O push do restante do código não é afetado.
- **Alternativa local** (mesma conta): `cd worker && npx wrangler deploy` depois de `npx wrangler login`.
- **URL**: o `wrangler` imprime `https://propgen-api.<seu-subdominio>.workers.dev`; a mesma URL aparece no resumo do job.

## 7. Apontar o front para o Worker

Em `web/index.html` (por volta da linha 520) existe uma única constante:

```js
const PROPGEN_API_PADRAO = 'https://propgen-api.<seu-subdominio>.workers.dev';
```

- Sem barra no fim.
- Overrides temporários continuam funcionando, nesta ordem: `?api=https://...` na URL e depois `localStorage.setItem('propgen_api', 'https://...')`.
- Commit e push: `web/` é servido pelo GitHub Pages e não dispara o workflow do Worker.

## 8. Teste rápido

```bash
curl -s https://propgen-api.<seu-subdominio>.workers.dev/painel

curl -s -X POST https://propgen-api.<seu-subdominio>.workers.dev/caso \
  -H 'content-type: application/json' \
  -d '{"texto":"A Vitalis Saúde, 1.200 vidas, quer renovar no Plano Plus. Valor anual de R$ 1.440.000 e estão pedindo 18% de desconto."}'
```

Esperado: `/painel` devolve os totais; `/caso` devolve `decisao.permitido = false`, `desconto_maximo = 12`, `papel_aprovador = diretor` e citações da cláusula 4.2. Outras rotas: `GET /propostas`, `GET /custos`, `GET /evals`, `GET /rag`, `GET /admin`, `POST /proposta`, `POST /aprovacao`, `GET /auditoria/<id>`.

## 9. Problemas comuns

| Sintoma | Causa | Solução |
|---|---|---|
| Action falha: "CLOUDFLARE_API_TOKEN ausente" | Segredo do repositório não cadastrado | Passo 3 |
| `Authentication error [code: 10000]` | Token revogado, digitado errado ou sem *Workers Scripts:Edit* | Recriar o token (passo 2) e atualizar o segredo |
| "Could not determine account id" / conta não encontrada | `CLOUDFLARE_ACCOUNT_ID` errado | Copiar de novo no dashboard (passo 1) |
| O site abre mas mostra "API fora do ar"; console com erro de CORS | `ALLOWED_ORIGIN` ≠ origem do Pages | Corrigir o passo 5 e redeployar |
| `500 supabase ... → 401` | `SUPABASE_SERVICE_KEY` ausente ou errada | Passo 4 |
| `500 gemini 400/403` | `GEMINI_API_KEY` ausente, inválida ou sem cota | Passo 4 |
| `/caso` responde mas sem citações | Tabelas do RAG sem seed | Rodar os SQL (passo 4) |

## 10. Segurança

- Nenhum valor de segredo é commitado: dois ficam nos secrets do GitHub Actions, três no cofre criptografado da Cloudflare. O `.gitignore` bloqueia `.dev.vars`, `.env*`, `.dbpass`, `.publishable`, `*.pem`, `*.key`.
- Rotação: token da Cloudflare → *Roll*/*Recreate* em API Tokens e atualizar o segredo do GitHub; segredos do Worker → rodar `wrangler secret put` de novo; vazou a `service_role` → rotacionar no Supabase na hora.
- Nunca coloque `SUPABASE_SERVICE_KEY` em `web/`: a página é pública.
