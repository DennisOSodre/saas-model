---
name: project-guide
description: Use no início de qualquer tarefa neste repositório (SaaS React + Vite + Supabase + Asaas + Resend): mapa de pastas, comandos de verificação e regras que valem para todo o projeto.
---

# Guia do projeto

Responda em português do Brasil. Código, nomes de arquivos e identificadores em inglês; textos da interface e e-mails em português.

## Mapa

- `src/` — app React (páginas em `pages/`, UI em `components/ui` [shadcn], regras de acesso em `components/auth`, estado de login em `contexts/AuthContext.tsx`, dados em `hooks/`).
- `supabase/migrations/` — esquema do banco com RLS. Nunca edite uma migration já aplicada; crie outra.
- `supabase/functions/` — Edge Functions em Deno: `asaas-create-payment`, `asaas-webhook`, `send-email`, `auth-email-hook`; código comum em `_shared/`.
- `Dockerfile` + `nginx.conf` — build estático servido pelo Nginx (Easypanel).
- `README*.md` — documentação em 7 idiomas (o português é `README.md`).

## Comandos (rode antes de concluir)

```bash
npm run typecheck && npm run lint && npm run build
```

Edge Functions: veja a skill `supabase-edge-functions` (o `deno check` precisa rodar numa cópia fora do repositório).

## Regras que valem para tudo

1. **Segredos nunca vão para o frontend nem para o Git.** O navegador só recebe `VITE_SUPABASE_URL` e a chave anon. Chaves do Asaas/Resend, `ASAAS_WEBHOOK_TOKEN` e a service role ficam só em Edge Functions (`supabase secrets set`). Novas variáveis entram em `.env.example` (frontend) ou `supabase/.env.example` (funções), sem valores reais.
2. **Escrita sensível só pelo servidor.** `payments` e `webhook_events` são escritas apenas pela service role; o cliente só lê as próprias linhas.
3. **Cartão de crédito:** o pagamento acontece na fatura hospedada do Asaas (`invoiceUrl`). Não colete nem trafegue número de cartão neste projeto.
4. Mudou o banco → atualize `src/integrations/supabase/types.ts` e, se o contrato de uma função mudar, o hook que a chama.
5. Mudou algo que o usuário configura (variável, passo de deploy, webhook) → atualize **todos** os READMEs (pt, en, fr, es, de, it, zh-CN), mantendo a estrutura de seções idêntica.
6. Commits: autor Dennis Sodré, com o trailer `Co-Authored-By` do Claude. Não envie para a `main` nem crie PR sem pedido explícito.
