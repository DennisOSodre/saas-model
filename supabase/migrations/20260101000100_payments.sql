-- Cobranças (espelho local das cobranças criadas no Asaas) -------------------

create type public.payment_method as enum ('PIX', 'BOLETO', 'CREDIT_CARD');
create type public.payment_status as enum
  ('PENDING', 'RECEIVED', 'CONFIRMED', 'OVERDUE', 'REFUNDED', 'CANCELED', 'FAILED');

create table public.payments (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  asaas_payment_id text not null unique,
  method           public.payment_method not null,
  status           public.payment_status not null default 'PENDING',
  value            numeric(12, 2) not null check (value > 0),
  description      text,
  due_date         date,
  invoice_url      text,
  bank_slip_url    text,
  pix_payload      text,
  pix_qr_code      text,
  paid_at          timestamptz,
  paid_email_sent_at timestamptz,         -- evita e-mail de confirmação duplicado
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index payments_user_id_created_at_idx on public.payments (user_id, created_at desc);

create trigger payments_set_updated_at
  before update on public.payments
  for each row execute function public.set_updated_at();

-- RLS -------------------------------------------------------------------------
alter table public.payments enable row level security;

create policy "payments: ler as próprias"
  on public.payments for select
  to authenticated
  using (user_id = (select auth.uid()));

-- Nenhuma policy de insert/update/delete: só a service role (Edge Functions,
-- que ignora RLS) cria e altera cobranças. O cliente apenas lê.
revoke all on public.payments from anon, authenticated;
grant select on public.payments to authenticated;
