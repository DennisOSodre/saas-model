---
name: resend-emails
description: Use ao criar ou alterar e-mails transacionais (boas-vindas, confirmação de cadastro, recuperação de senha, pagamento confirmado), templates, send-email, auth-email-hook ou configuração do Resend.
---

# E-mails com Resend

## Peças

- `supabase/functions/_shared/resend.ts` — `sendEmail({ to, subject, html, text, idempotencyKey })` via API REST do Resend. Exige `RESEND_API_KEY` e `EMAIL_FROM`.
- `supabase/functions/_shared/email-templates.ts` — templates em HTML simples + versão texto. **Todo texto dinâmico passa por `esc()`** (nome do usuário, valores), para evitar injeção de HTML.
- `send-email` — uso interno (service role): templates `welcome` e `payment-confirmed`.
- `auth-email-hook` — *Send Email Hook* do Supabase Auth: `signup` (confirmação + boas-vindas), `recovery`, `magiclink`, `invite`, `email_change`, `reauthentication`.
- O `asaas-webhook` envia o e-mail de pagamento confirmado diretamente com `sendEmail`.

## Regras

1. **Hook de auth:** validar sempre a assinatura (`standardwebhooks`) com `SEND_EMAIL_HOOK_SECRET` (remova o prefixo `v1,whsec_`). Sem assinatura válida → 401 e nada é enviado. Falha ao enviar → resposta de erro no formato `{ error: { http_code, message } }`.
2. **Link de verificação:** `${SUPABASE_URL}/auth/v1/verify?token=<token_hash>&type=<tipo>&redirect_to=<url>`. O `redirect_to` precisa estar em *Redirect URLs* do Supabase.
3. Pagamento: `Idempotency-Key` = `payment-confirmed/<asaas_payment_id>`.
4. Novo template: crie a função em `email-templates.ts` reutilizando `layout()`, texto em português, assunto curto; se for chamado por `send-email`, acrescente à união discriminada de `bodySchema`.
5. `email_change` no hook é implementação básica — teste o fluxo antes de depender dele.

## Configuração (o usuário faz no painel)

- Verificar o domínio no Resend (SPF/DKIM). Sem isso só envia para o próprio e-mail da conta.
- `EMAIL_FROM` com remetente do domínio verificado.
- *Authentication → Hooks → Send Email* (HTTPS) apontando para `/functions/v1/auth-email-hook`; o segredo gerado vai em `SEND_EMAIL_HOOK_SECRET`.
- O bloco `[auth.hook.send_email]` do `config.toml` vale só para o ambiente local.

## Testar

Use o domínio de teste do Resend ou o seu e-mail; confira os dois formatos (HTML e texto) e que links apontam para o domínio correto.
