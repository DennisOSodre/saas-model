---
name: supabase-edge-functions
description: Use ao criar, alterar, verificar ou publicar Edge Functions (Deno) em supabase/functions: CORS, autenticação, segredos, verify_jwt e checagem de tipos.
---

# Edge Functions (Deno)

## Estrutura

- Uma pasta por função em `supabase/functions/<nome>/index.ts`; código comum em `_shared/` (`cors.ts`, `supabase-admin.ts`, `asaas.ts`, `resend.ts`, `email-templates.ts`).
- Imports com `npm:` (ex.: `npm:@supabase/supabase-js@2`, `npm:zod@3`). Dentro das funções, **Zod 3**; o frontend usa Zod 4 — não misture as APIs.
- `SUPABASE_URL`, `SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` já são injetados. Segredos próprios **não podem** começar com `SUPABASE_`.

## Autenticação de cada função (`supabase/config.toml`)

| Função | `verify_jwt` | Como se protege |
|---|---|---|
| `asaas-create-payment` | `true` | Valida o usuário com `createUserClient(authorization).auth.getUser()` e usa `user.id` do token, nunca do corpo. |
| `asaas-webhook` | `false` | Header `asaas-access-token` comparado em tempo constante com `ASAAS_WEBHOOK_TOKEN`. |
| `auth-email-hook` | `false` | Assinatura Standard Webhooks (`SEND_EMAIL_HOOK_SECRET`). |
| `send-email` | `false` | Confere no código que o Bearer é a service role (uso servidor-a-servidor). |

Ao criar função nova, decida o modelo de autenticação **antes** de escrever a lógica e registre-o no `config.toml`.

## Regras

- Valide toda entrada com Zod e responda 400 com mensagem clara.
- Use `createAdminClient()` (service role, ignora RLS) só depois de autenticar o chamador e sempre filtrando por `user.id`.
- Não devolva erros internos ao cliente: logue com `console.error` e responda mensagem genérica (500/502).
- Comparação de segredos: `timingSafeEqual` de `_shared/supabase-admin.ts`.
- CORS: `corsHeaders` e `json()` de `_shared/cors.ts`; responda `OPTIONS`. Em produção defina `ALLOWED_ORIGIN`.

## Verificar tipos (importante)

O `package.json` na raiz faz o Deno procurar `node_modules`. Rode a checagem numa **cópia fora do repositório**:

```bash
rm -rf /tmp/fncheck && cp -r supabase/functions /tmp/fncheck && cd /tmp/fncheck
deno check asaas-create-payment/index.ts asaas-webhook/index.ts send-email/index.ts auth-email-hook/index.ts
```

Se não houver Deno: `npm i deno` num diretório temporário e use o binário de `node_modules/.bin/deno`.

## Publicar

```bash
cp supabase/.env.example supabase/.env      # preencha; o arquivo é ignorado pelo Git
supabase secrets set --env-file supabase/.env
supabase functions deploy <nome>
```
