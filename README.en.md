[🇧🇷 Português](README.md) · **🇺🇸 English** · [🇫🇷 Français](README.fr.md) · [🇪🇸 Español](README.es.md) · [🇩🇪 Deutsch](README.de.md) · [🇮🇹 Italiano](README.it.md) · [🇨🇳 中文](README.zh-CN.md)

# SaaS Model

SaaS starter template: **React + Vite + TypeScript + Tailwind + shadcn/ui** on the frontend, **Supabase** (auth, RLS-protected database, Edge Functions), payments with **Asaas** (Pix, boleto and credit card) and transactional emails with **Resend**. Deployed with Docker + Nginx on **Easypanel** (Hostinger VPS).

## How it works

| Part | What it does |
|---|---|
| `src/` | React app: login, sign-up, password recovery, dashboard and payments. Private routes use `ProtectedRoute`. |
| `supabase/migrations` | `profiles` (created by a trigger on sign-up), `payments` and `webhook_events`, all with RLS. |
| `asaas-create-payment` | An authenticated user creates a charge (Pix/boleto/card). Creates the Asaas customer on first use. |
| `asaas-webhook` | Validates the Asaas token, ignores duplicate events and updates the payment status. |
| `send-email` | Sends welcome and payment-confirmed emails. Internal use only (requires the service role). |
| `auth-email-hook` | Supabase Auth *Send Email Hook*: sign-up confirmation and password recovery through Resend. |

Security decisions:

- The browser only knows `VITE_SUPABASE_URL` and the anon key. Asaas and Resend keys and the service role live only in the Edge Functions.
- `payments` and `webhook_events` have no write policies: only the service role writes. Users can only read their own charges.
- `profiles`: users can edit only `full_name` and `cpf_cnpj` (column-level grant). `asaas_customer_id` is written by the server only.
- **Credit card:** payment happens on Asaas' hosted invoice page (`invoiceUrl`), so card data never touches your server.
- **Webhook:** requires the `asaas-access-token` header (constant-time comparison). Each event is stored in `webhook_events` (unique key on the event `id`). An already-processed event gets a `200` without being reprocessed. If processing fails, it answers `500` and Asaas retries.

## 1. Running locally

```bash
npm install
cp .env.example .env      # fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm run dev               # http://localhost:8080
npm run typecheck && npm run lint && npm run build
```

## 2. Supabase

1. Create a project at supabase.com and note the URL and anon key (*Project Settings → API*).
2. Install the CLI and link the project:
   ```bash
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   supabase db push          # applies the migrations
   ```
3. *Authentication → URL Configuration*: set the **Site URL** (`https://app.yourdomain.com`) and add `https://app.yourdomain.com/**` to **Redirect URLs**. Without this, confirmation and recovery links won't return to the app.
4. *Authentication → Providers → Email*: keep *Confirm email* on.

## 3. Resend (emails)

1. At resend.com, add and **verify your domain** (SPF and DKIM DNS records). Without a verified domain you can only send to your own address.
2. Create an API key and use a sender from that domain in `EMAIL_FROM`.
3. Enable the auth email hook: *Authentication → Hooks → Send Email* → type **HTTPS** → URL `https://YOUR_PROJECT_REF.supabase.co/functions/v1/auth-email-hook` → **Generate secret** and copy the value (`v1,whsec_...`) into `SEND_EMAIL_HOOK_SECRET`.

> The `[auth.hook.send_email]` block in `config.toml` applies to the local environment (`supabase start`). On the hosted project, use the dashboard settings above.

## 4. Asaas

1. Create an account and use the **sandbox** (`ASAAS_ENV=sandbox`) until everything is validated. Generate the API key under *Integrations*.
2. Choose a long random `ASAAS_WEBHOOK_TOKEN`, e.g. `openssl rand -hex 32`.
3. Under *Integrations → Webhooks*, create a webhook:
   - **URL:** `https://YOUR_PROJECT_REF.supabase.co/functions/v1/asaas-webhook`
   - **Authentication token:** the same `ASAAS_WEBHOOK_TOKEN`
   - **Events:** `PAYMENT_CONFIRMED`, `PAYMENT_RECEIVED`, `PAYMENT_OVERDUE`, `PAYMENT_REFUNDED`, `PAYMENT_DELETED`, `PAYMENT_CREDIT_CARD_CAPTURE_REFUSED`, `PAYMENT_REPROVED_BY_RISK_ANALYSIS`
4. For production: switch to a production API key and set `ASAAS_ENV=production`.

## 5. Edge Function secrets and deploy

```bash
cp supabase/.env.example supabase/.env     # fill in the values (the file is git-ignored)
supabase secrets set --env-file supabase/.env
supabase functions deploy asaas-create-payment
supabase functions deploy asaas-webhook
supabase functions deploy send-email
supabase functions deploy auth-email-hook
```

Each function's authentication is set in `supabase/config.toml` (`verify_jwt`): the webhook and the email hook validate a token/signature in their own code, and `send-email` checks the service role in code.

## 6. Deploying on Easypanel (Hostinger)

1. Push this repository to GitHub.
2. In Easypanel: **Create Project → + Service → App**.
3. **Source:** GitHub, repository and main branch. **Build:** *Dockerfile* (path `Dockerfile`).
4. **Build variables:** set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as *build args* or environment variables, depending on your Easypanel version. They are baked into the bundle **at build time**: if you change a value, redeploy. If you see `undefined` or a blank page with a variables error, look here.
5. **Container port:** `80`.
6. **Domains:** add `app.yourdomain.com` and enable HTTPS (Let's Encrypt). In DNS (Hostinger, if the domain is there), create an **A** record pointing to the VPS IP and wait for propagation. Ports 80 and 443 must be open.
7. Optional: enable auto-deploy on every push.
8. Check `https://app.yourdomain.com/healthz` (should return `ok`) and reload an inner route such as `/dashboard` (should open, no 404).

Test the image locally:

```bash
docker build -t saas-model \
  --build-arg VITE_SUPABASE_URL=https://YOUR.supabase.co \
  --build-arg VITE_SUPABASE_ANON_KEY=YOUR_ANON_KEY .
docker run --rm -p 8080:80 saas-model
```

## Pre-production checklist

- [ ] Domain verified in Resend and `EMAIL_FROM` on the same domain
- [ ] Supabase Site URL and Redirect URLs pointing to the final domain
- [ ] `ASAAS_ENV=production` with a production API key and the webhook registered
- [ ] End-to-end test payment in the sandbox (Pix, boleto and card) and email received
- [ ] Resending the same event from the Asaas dashboard does not send a second email
- [ ] Review the Supabase Security Advisor

## Known limitations

- The webhook handles one event at a time. If Asaas delivers the **same** event in two simultaneous requests, both may process it. The effect is harmless (status updates are idempotent and the email is only sent while `paid_email_sent_at` is empty), but it is not a strict lock.
- There is no CSP in Nginx; tailor one to your domain if you want stricter headers.
- The email-change (`email_change`) message in the hook is a basic implementation; test that flow before relying on it.

## License

Released under the MIT License. See the [LICENSE](LICENSE) file.

## Author

Created by [DennisOSodre](https://github.com/DennisOSodre), with the help of Claude Code. Suggestions and contributions are welcome through issues and pull requests.
