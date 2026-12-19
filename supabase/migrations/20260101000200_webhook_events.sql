-- Idempotência do webhook do Asaas -------------------------------------------
-- O Asaas reenvia eventos (retries, falhas de rede). A chave única em event_id
-- garante que cada evento seja processado uma única vez.

create table public.webhook_events (
  event_id     text primary key,          -- campo "id" do payload do Asaas
  event_type   text not null,
  payload      jsonb not null,
  received_at  timestamptz not null default now(),
  processed_at timestamptz
);

-- RLS ligado e SEM policies: nenhum acesso via API pública. Somente a service
-- role (que ignora RLS) lê e escreve nesta tabela.
alter table public.webhook_events enable row level security;
revoke all on public.webhook_events from anon, authenticated;
