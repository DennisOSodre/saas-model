[🇧🇷 Português](README.md) · [🇺🇸 English](README.en.md) · [🇫🇷 Français](README.fr.md) · [🇪🇸 Español](README.es.md) · [🇩🇪 Deutsch](README.de.md) · **🇮🇹 Italiano** · [🇨🇳 中文](README.zh-CN.md)

# SaaS Model

Modello di base per un SaaS: **React + Vite + TypeScript + Tailwind + shadcn/ui** sul frontend, **Supabase** (autenticazione, database con RLS, Edge Functions), pagamenti con **Asaas** (Pix, boleto e carta di credito) ed e-mail transazionali con **Resend**. Deploy con Docker + Nginx su **Easypanel** (VPS Hostinger).

## Come funziona

| Parte | Cosa fa |
|---|---|
| `src/` | App React: login, registrazione, recupero password, dashboard e pagamenti. Rotte private con `ProtectedRoute`. |
| `supabase/migrations` | `profiles` (creato da un trigger alla registrazione), `payments` e `webhook_events`, tutte con RLS. |
| `asaas-create-payment` | Un utente autenticato crea un addebito (Pix/boleto/carta). Crea il cliente su Asaas la prima volta. |
| `asaas-webhook` | Valida il token di Asaas, ignora gli eventi duplicati e aggiorna lo stato del pagamento. |
| `send-email` | Invia le e-mail di benvenuto e di pagamento confermato. Uso interno (richiede la service role). |
| `auth-email-hook` | *Send Email Hook* di Supabase Auth: conferma di registrazione e recupero password tramite Resend. |

Scelte di sicurezza:

- Il browser conosce solo `VITE_SUPABASE_URL` e la chiave anon. Le chiavi di Asaas e Resend e la service role restano solo nelle Edge Functions.
- `payments` e `webhook_events` non hanno policy di scrittura: scrive solo la service role. L'utente legge solo i propri addebiti.
- `profiles`: l'utente modifica solo `full_name` e `cpf_cnpj` (permesso per colonna). `asaas_customer_id` è scritto solo dal server.
- **Carta:** il pagamento avviene sulla pagina della fattura di Asaas (`invoiceUrl`), quindi i dati della carta non passano mai dal tuo server.
- **Webhook:** richiede l'header `asaas-access-token` (confronto in tempo costante). Ogni evento viene salvato in `webhook_events` (chiave univoca sull'`id` dell'evento). Un evento già elaborato riceve `200` senza essere rielaborato. Se l'elaborazione fallisce, risponde `500` e Asaas riprova.

## 1. Esecuzione in locale

```bash
npm install
cp .env.example .env      # compila VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY
npm run dev               # http://localhost:8080
npm run typecheck && npm run lint && npm run build
```

## 2. Supabase

1. Crea un progetto su supabase.com e annota URL e chiave anon (*Project Settings → API*).
2. Installa la CLI e collega il progetto:
   ```bash
   supabase login
   supabase link --project-ref IL_TUO_PROJECT_REF
   supabase db push          # applica le migrazioni
   ```
3. *Authentication → URL Configuration*: imposta la **Site URL** (`https://app.tuodominio.com`) e aggiungi `https://app.tuodominio.com/**` in **Redirect URLs**. Senza questo, i link di conferma e di recupero non tornano all'app.
4. *Authentication → Providers → Email*: lascia attivo *Confirm email*.

## 3. Resend (e-mail)

1. Su resend.com aggiungi e **verifica il tuo dominio** (record DNS SPF e DKIM). Senza dominio verificato puoi scrivere solo al tuo indirizzo.
2. Crea una API key e usa in `EMAIL_FROM` un mittente di quel dominio.
3. Attiva l'hook e-mail di autenticazione: *Authentication → Hooks → Send Email* → tipo **HTTPS** → URL `https://IL_TUO_PROJECT_REF.supabase.co/functions/v1/auth-email-hook` → **Generate secret** e copia il valore (`v1,whsec_...`) in `SEND_EMAIL_HOOK_SECRET`.

> Il blocco `[auth.hook.send_email]` di `config.toml` vale per l'ambiente locale (`supabase start`). Sul progetto ospitato, la configurazione è quella del pannello indicata sopra.

## 4. Asaas

1. Crea un account e usa la **sandbox** (`ASAAS_ENV=sandbox`) finché non hai validato tutto. Genera la API key in *Integrações*.
2. Scegli un `ASAAS_WEBHOOK_TOKEN` casuale e lungo, ad esempio `openssl rand -hex 32`.
3. In *Integrações → Webhooks*, crea un webhook:
   - **URL:** `https://IL_TUO_PROJECT_REF.supabase.co/functions/v1/asaas-webhook`
   - **Token di autenticazione:** lo stesso `ASAAS_WEBHOOK_TOKEN`
   - **Eventi:** `PAYMENT_CONFIRMED`, `PAYMENT_RECEIVED`, `PAYMENT_OVERDUE`, `PAYMENT_REFUNDED`, `PAYMENT_DELETED`, `PAYMENT_CREDIT_CARD_CAPTURE_REFUSED`, `PAYMENT_REPROVED_BY_RISK_ANALYSIS`
4. Per la produzione: usa una API key di produzione e `ASAAS_ENV=production`.

## 5. Segreti e deploy delle Edge Functions

```bash
cp supabase/.env.example supabase/.env     # compila i valori (il file è ignorato da Git)
supabase secrets set --env-file supabase/.env
supabase functions deploy asaas-create-payment
supabase functions deploy asaas-webhook
supabase functions deploy send-email
supabase functions deploy auth-email-hook
```

L'autenticazione di ogni funzione è in `supabase/config.toml` (`verify_jwt`): il webhook e l'hook e-mail validano un token/firma nel proprio codice, e `send-email` controlla la service role nel codice.

## 6. Deploy su Easypanel (Hostinger)

1. Carica questo repository su GitHub.
2. In Easypanel: **Create Project → + Service → App**.
3. **Source:** GitHub, repository e branch principale. **Build:** *Dockerfile* (percorso `Dockerfile`).
4. **Variabili di build:** imposta `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` come *build args* o variabili d'ambiente, a seconda della tua versione di Easypanel. Vengono incorporate nel bundle **al momento del build**: se cambi un valore, rifai il deploy. Se vedi `undefined` o una pagina bianca con errore sulle variabili, controlla qui.
5. **Porta del container:** `80`.
6. **Domains:** aggiungi `app.tuodominio.com` e attiva HTTPS (Let's Encrypt). Nel DNS (Hostinger, se il dominio è lì) crea un record **A** verso l'IP della VPS e attendi la propagazione. Le porte 80 e 443 devono essere aperte.
7. Facoltativo: attiva il deploy automatico a ogni push.
8. Controlla `https://app.tuodominio.com/healthz` (deve rispondere `ok`) e ricarica una rotta interna come `/dashboard` (deve aprirsi, senza 404).

Prova l'immagine in locale:

```bash
docker build -t saas-model \
  --build-arg VITE_SUPABASE_URL=https://TUO.supabase.co \
  --build-arg VITE_SUPABASE_ANON_KEY=TUA_ANON_KEY .
docker run --rm -p 8080:80 saas-model
```

## Checklist prima della produzione

- [ ] Dominio verificato in Resend e `EMAIL_FROM` dello stesso dominio
- [ ] Site URL e Redirect URLs di Supabase puntano al dominio finale
- [ ] `ASAAS_ENV=production` con API key di produzione e webhook registrato
- [ ] Pagamento di prova end-to-end nella sandbox (Pix, boleto e carta) ed e-mail ricevuta
- [ ] Il reinvio dello stesso evento dal pannello Asaas non genera una seconda e-mail
- [ ] Controllare il Security Advisor di Supabase

## Limiti noti

- Il webhook elabora un evento alla volta. Se Asaas consegna lo **stesso** evento in due richieste simultanee, entrambe possono elaborarlo. L'effetto è innocuo (gli aggiornamenti di stato sono idempotenti e l'e-mail viene inviata solo finché `paid_email_sent_at` è vuoto), ma non è un lock rigoroso.
- Nginx non ha una CSP; adattane una al tuo dominio se vuoi header più restrittivi.
- L'e-mail di cambio indirizzo (`email_change`) nell'hook è un'implementazione di base; testa quel flusso prima di farci affidamento.

## Licenza

Distribuito con licenza MIT. Vedi il file [LICENSE](LICENSE).

## Autore

Creato da [DennisOSodre](https://github.com/DennisOSodre), con il supporto di Claude Code. Suggerimenti e contributi sono benvenuti tramite issue e pull request.
