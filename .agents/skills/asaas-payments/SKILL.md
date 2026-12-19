---
name: asaas-payments
description: Use ao mexer em cobranças com Asaas (Pix, boleto, cartão), na função asaas-create-payment, no webhook asaas-webhook, em status de pagamento ou idempotência de eventos.
---

# Pagamentos com Asaas

## Fluxo

1. Frontend (`useCreatePayment`) chama `asaas-create-payment` com `{ method, value, description?, cpfCnpj }` (CPF/CNPJ só dígitos).
2. A função autentica o usuário, cria o **cliente** no Asaas na primeira vez (grava `asaas_customer_id` e `cpf_cnpj` em `profiles`), cria a **cobrança**, busca o QR Code se for Pix e grava a linha em `payments` com a service role.
3. O Asaas chama `asaas-webhook` a cada mudança; o webhook atualiza `payments.status`.

API base: sandbox `https://api-sandbox.asaas.com/v3`, produção `https://api.asaas.com/v3` (variável `ASAAS_ENV`: `sandbox` | `production`). Autenticação por header `access_token`. Cliente em `supabase/functions/_shared/asaas.ts`.

## Cartão de crédito

`billingType: CREDIT_CARD` **sem dados de cartão** gera a cobrança paga na página `invoiceUrl`. Mantenha assim: nenhum dado de cartão passa pelo nosso servidor. Checkout transparente exigiria tratar requisitos de segurança (PCI); só faça se for pedido explicitamente.

## Webhook: regras que não podem quebrar

1. **Autenticar primeiro:** comparar `asaas-access-token` com `ASAAS_WEBHOOK_TOKEN` em tempo constante; sem token configurado, responder 500; token errado, 401.
2. **Idempotência:** inserir o evento em `webhook_events` (PK = `id` do evento, ex. `evt_...`). Erro `23505` = duplicado. Se `processed_at` já existe → responder `200` sem reprocessar. Se existe mas sem `processed_at` (falha anterior) → reprocessar.
3. **Só marcar `processed_at` depois de processar com sucesso.** Falha → responder `500` para o Asaas reenviar.
4. **Ordem dos eventos não é garantida:** nunca rebaixar `RECEIVED` para `CONFIRMED`.
5. **E-mail de confirmação uma vez só:** enviar apenas se o status é pago e `paid_email_sent_at` é nulo; gravar `paid_email_sent_at` após enviar. No cartão chegam `CONFIRMED` e depois `RECEIVED`. Use também `Idempotency-Key` no Resend.
6. Eventos que não interessam ou cobranças que não são nossas: responder `200` (e marcar como processado).

## Mapa evento → status

`PAYMENT_CONFIRMED`→CONFIRMED · `PAYMENT_RECEIVED`→RECEIVED · `PAYMENT_OVERDUE`→OVERDUE · `PAYMENT_REFUNDED`→REFUNDED · `PAYMENT_DELETED`→CANCELED · `PAYMENT_CREDIT_CARD_CAPTURE_REFUSED` e `PAYMENT_REPROVED_BY_RISK_ANALYSIS`→FAILED.

Para tratar um evento novo: adicione em `EVENT_TO_STATUS`, no enum `payment_status` (migration nova), em `PaymentStatus`/`PaymentStatusBadge` no frontend e **nos READMEs** (lista de eventos do webhook).

## Cuidados

- Valor mínimo do Asaas: R$ 5,00. Vencimento padrão: hoje + 3 dias.
- Erros do Asaas viram `AsaasError` (resposta 502 com a descrição); erros internos, 500 genérico.
- Teste sempre no sandbox. Reenviar o mesmo evento no painel do Asaas **não** pode gerar segundo e-mail.
