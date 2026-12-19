---
name: supabase-database
description: Use ao criar ou alterar tabelas, políticas RLS, grants, triggers ou tipos do banco Supabase (Postgres) deste projeto.
---

# Banco de dados Supabase

## Migrations

- Arquivos em `supabase/migrations/AAAAMMDDHHMMSS_nome.sql`, em ordem. **Nunca edite uma migration já aplicada em algum ambiente:** crie uma nova.
- Aplicar: `supabase db push` (projeto vinculado com `supabase link`).
- Funções `security definer` sempre com `set search_path = ''` e nomes totalmente qualificados (`public.tabela`, `auth.users`).

## Regras de RLS (obrigatórias)

1. Toda tabela em `public` tem `alter table ... enable row level security`.
2. Políticas por papel (`to authenticated`) e usando `(select auth.uid())` (avaliado uma vez por query).
3. Comece fechado: `revoke all on tabela from anon, authenticated;` e depois `grant` só o necessário.
4. Escrita por cliente só quando for realmente do usuário. Dados financeiros e de integração (`payments`, `webhook_events`) são escritos **apenas pela service role** (Edge Functions); o cliente só tem `select` das próprias linhas.
5. Prefira **grant por coluna** quando o usuário pode editar só parte da linha (ex.: `profiles`: apenas `full_name` e `cpf_cnpj`; `asaas_customer_id` é do servidor).
6. Tabela só de servidor (como `webhook_events`): RLS ligado e **sem nenhuma policy**.

## Tabelas atuais

- `profiles` — 1:1 com `auth.users`, criada pelo trigger `on_auth_user_created`.
- `payments` — espelho das cobranças do Asaas; `asaas_payment_id` único; `paid_email_sent_at` evita e-mail duplicado.
- `webhook_events` — idempotência do webhook; `event_id` é a chave primária.

## Depois de mudar o esquema

- Atualize `src/integrations/supabase/types.ts` (ou gere com `supabase gen types typescript --project-id <ref>` e ajuste o formato do arquivo).
- Se o MCP do Supabase estiver disponível, rode o advisor de segurança (`get_advisors`) após alterações de RLS.
- Revise as Edge Functions que leem/escrevem a tabela.
