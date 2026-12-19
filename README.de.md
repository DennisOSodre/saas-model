[🇧🇷 Português](README.md) · [🇺🇸 English](README.en.md) · [🇫🇷 Français](README.fr.md) · [🇪🇸 Español](README.es.md) · **🇩🇪 Deutsch** · [🇮🇹 Italiano](README.it.md) · [🇨🇳 中文](README.zh-CN.md)

# SaaS Model

Grundgerüst für ein SaaS: **React + Vite + TypeScript + Tailwind + shadcn/ui** im Frontend, **Supabase** (Authentifizierung, Datenbank mit RLS, Edge Functions), Zahlungen mit **Asaas** (Pix, Boleto und Kreditkarte) und transaktionale E-Mails mit **Resend**. Deployment mit Docker + Nginx auf **Easypanel** (Hostinger-VPS).

## Funktionsweise

| Teil | Aufgabe |
|---|---|
| `src/` | React-App: Login, Registrierung, Passwort-Wiederherstellung, Dashboard und Zahlungen. Private Routen mit `ProtectedRoute`. |
| `supabase/migrations` | `profiles` (per Trigger bei der Registrierung erstellt), `payments` und `webhook_events`, alle mit RLS. |
| `asaas-create-payment` | Ein angemeldeter Nutzer erstellt eine Zahlung (Pix/Boleto/Karte). Legt den Asaas-Kunden beim ersten Mal an. |
| `asaas-webhook` | Prüft das Asaas-Token, ignoriert doppelte Ereignisse und aktualisiert den Zahlungsstatus. |
| `send-email` | Versendet Willkommens- und Zahlungsbestätigungs-E-Mails. Nur intern (erfordert die Service Role). |
| `auth-email-hook` | *Send Email Hook* von Supabase Auth: Registrierungsbestätigung und Passwort-Wiederherstellung über Resend. |

Sicherheitsentscheidungen:

- Der Browser kennt nur `VITE_SUPABASE_URL` und den anon-Schlüssel. Asaas- und Resend-Schlüssel sowie die Service Role liegen ausschließlich in den Edge Functions.
- `payments` und `webhook_events` haben keine Schreib-Policies: Nur die Service Role schreibt. Nutzer lesen nur ihre eigenen Zahlungen.
- `profiles`: Nutzer dürfen nur `full_name` und `cpf_cnpj` ändern (Berechtigung pro Spalte). `asaas_customer_id` schreibt nur der Server.
- **Kreditkarte:** Die Zahlung erfolgt auf der von Asaas gehosteten Rechnungsseite (`invoiceUrl`); Kartendaten gelangen so nie auf Ihren Server.
- **Webhook:** Verlangt den Header `asaas-access-token` (Vergleich in konstanter Zeit). Jedes Ereignis wird in `webhook_events` gespeichert (eindeutiger Schlüssel auf der Ereignis-`id`). Ein bereits verarbeitetes Ereignis erhält `200`, ohne erneut verarbeitet zu werden. Schlägt die Verarbeitung fehl, antwortet er mit `500` und Asaas versucht es erneut.

## 1. Lokal ausführen

```bash
npm install
cp .env.example .env      # VITE_SUPABASE_URL und VITE_SUPABASE_ANON_KEY eintragen
npm run dev               # http://localhost:8080
npm run typecheck && npm run lint && npm run build
```

## 2. Supabase

1. Erstellen Sie auf supabase.com ein Projekt und notieren Sie URL und anon-Schlüssel (*Project Settings → API*).
2. Installieren Sie die CLI und verknüpfen Sie das Projekt:
   ```bash
   supabase login
   supabase link --project-ref IHR_PROJECT_REF
   supabase db push          # wendet die Migrationen an
   ```
3. *Authentication → URL Configuration*: Setzen Sie die **Site URL** (`https://app.ihredomain.com`) und fügen Sie `https://app.ihredomain.com/**` zu den **Redirect URLs** hinzu. Ohne dies führen Bestätigungs- und Wiederherstellungslinks nicht zur App zurück.
4. *Authentication → Providers → Email*: *Confirm email* eingeschaltet lassen.

## 3. Resend (E-Mails)

1. Fügen Sie auf resend.com Ihre Domain hinzu und **verifizieren Sie sie** (DNS-Einträge SPF und DKIM). Ohne verifizierte Domain können Sie nur an Ihre eigene Adresse senden.
2. Erstellen Sie einen API-Key und verwenden Sie in `EMAIL_FROM` einen Absender dieser Domain.
3. Aktivieren Sie den Auth-E-Mail-Hook: *Authentication → Hooks → Send Email* → Typ **HTTPS** → URL `https://IHR_PROJECT_REF.supabase.co/functions/v1/auth-email-hook` → **Generate secret** und den Wert (`v1,whsec_...`) in `SEND_EMAIL_HOOK_SECRET` eintragen.

> Der Block `[auth.hook.send_email]` in `config.toml` gilt für die lokale Umgebung (`supabase start`). Im gehosteten Projekt gilt die Konfiguration im Dashboard wie oben.

## 4. Asaas

1. Legen Sie ein Konto an und nutzen Sie die **Sandbox** (`ASAAS_ENV=sandbox`), bis alles validiert ist. Den API-Key erzeugen Sie unter *Integrações*.
2. Wählen Sie ein langes, zufälliges `ASAAS_WEBHOOK_TOKEN`, z. B. mit `openssl rand -hex 32`.
3. Erstellen Sie unter *Integrações → Webhooks* einen Webhook:
   - **URL:** `https://IHR_PROJECT_REF.supabase.co/functions/v1/asaas-webhook`
   - **Authentifizierungs-Token:** dasselbe `ASAAS_WEBHOOK_TOKEN`
   - **Ereignisse:** `PAYMENT_CONFIRMED`, `PAYMENT_RECEIVED`, `PAYMENT_OVERDUE`, `PAYMENT_REFUNDED`, `PAYMENT_DELETED`, `PAYMENT_CREDIT_CARD_CAPTURE_REFUSED`, `PAYMENT_REPROVED_BY_RISK_ANALYSIS`
4. Für die Produktion: Produktions-API-Key verwenden und `ASAAS_ENV=production` setzen.

## 5. Secrets und Deployment der Edge Functions

```bash
cp supabase/.env.example supabase/.env     # Werte eintragen (Datei wird von Git ignoriert)
supabase secrets set --env-file supabase/.env
supabase functions deploy asaas-create-payment
supabase functions deploy asaas-webhook
supabase functions deploy send-email
supabase functions deploy auth-email-hook
```

Die Authentifizierung jeder Funktion steht in `supabase/config.toml` (`verify_jwt`): Webhook und E-Mail-Hook prüfen Token/Signatur im eigenen Code, und `send-email` prüft die Service Role im Code.

## 6. Deployment auf Easypanel (Hostinger)

1. Pushen Sie dieses Repository zu GitHub.
2. In Easypanel: **Create Project → + Service → App**.
3. **Source:** GitHub, Repository und Hauptbranch. **Build:** *Dockerfile* (Pfad `Dockerfile`).
4. **Build-Variablen:** Setzen Sie `VITE_SUPABASE_URL` und `VITE_SUPABASE_ANON_KEY` als *Build Args* oder Umgebungsvariablen, je nach Easypanel-Version. Sie werden **zur Build-Zeit** ins Bundle eingebettet: Bei einer Änderung neu deployen. Sehen Sie `undefined` oder eine leere Seite mit Variablenfehler, liegt es meist hier.
5. **Container-Port:** `80`.
6. **Domains:** Fügen Sie `app.ihredomain.com` hinzu und aktivieren Sie HTTPS (Let's Encrypt). Legen Sie im DNS (Hostinger, falls die Domain dort liegt) einen **A**-Eintrag auf die IP des VPS an und warten Sie auf die Propagation. Die Ports 80 und 443 müssen offen sein.
7. Optional: Auto-Deploy bei jedem Push aktivieren.
8. Prüfen Sie `https://app.ihredomain.com/healthz` (sollte `ok` liefern) und laden Sie eine interne Route wie `/dashboard` neu (sollte sich öffnen, ohne 404).

Image lokal testen:

```bash
docker build -t saas-model \
  --build-arg VITE_SUPABASE_URL=https://IHR.supabase.co \
  --build-arg VITE_SUPABASE_ANON_KEY=IHR_ANON_KEY .
docker run --rm -p 8080:80 saas-model
```

## Checkliste vor dem Produktivbetrieb

- [ ] Domain in Resend verifiziert und `EMAIL_FROM` auf derselben Domain
- [ ] Site URL und Redirect URLs in Supabase zeigen auf die finale Domain
- [ ] `ASAAS_ENV=production` mit Produktions-API-Key und registriertem Webhook
- [ ] Ende-zu-Ende-Testzahlung in der Sandbox (Pix, Boleto und Karte) und E-Mail erhalten
- [ ] Erneutes Senden desselben Ereignisses aus dem Asaas-Dashboard löst keine zweite E-Mail aus
- [ ] Supabase Security Advisor prüfen

## Bekannte Einschränkungen

- Der Webhook verarbeitet ein Ereignis nach dem anderen. Liefert Asaas dasselbe Ereignis in zwei gleichzeitigen Anfragen, können beide es verarbeiten. Die Auswirkung ist harmlos (Statusupdates sind idempotent, und die E-Mail wird nur gesendet, solange `paid_email_sent_at` leer ist), es ist aber keine strikte Sperre.
- Nginx hat keine CSP; passen Sie eine an Ihre Domain an, wenn Sie strengere Header möchten.
- Die E-Mail zur Änderung der E-Mail-Adresse (`email_change`) im Hook ist eine einfache Implementierung; testen Sie diesen Ablauf, bevor Sie sich darauf verlassen.

## Lizenz

Veröffentlicht unter der MIT-Lizenz. Siehe die Datei [LICENSE](LICENSE).

## Autor

Erstellt von [DennisOSodre](https://github.com/DennisOSodre) mit Unterstützung von Claude Code. Vorschläge und Beiträge sind über Issues und Pull Requests willkommen.
