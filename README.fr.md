[🇧🇷 Português](README.md) · [🇺🇸 English](README.en.md) · **🇫🇷 Français** · [🇪🇸 Español](README.es.md) · [🇩🇪 Deutsch](README.de.md) · [🇮🇹 Italiano](README.it.md) · [🇨🇳 中文](README.zh-CN.md)

# SaaS Model

Modèle de base pour un SaaS : **React + Vite + TypeScript + Tailwind + shadcn/ui** côté frontend, **Supabase** (authentification, base de données protégée par RLS, Edge Functions), paiements avec **Asaas** (Pix, boleto et carte bancaire) et e-mails transactionnels avec **Resend**. Déploiement avec Docker + Nginx sur **Easypanel** (VPS Hostinger).

## Fonctionnement

| Élément | Rôle |
|---|---|
| `src/` | Application React : connexion, inscription, récupération du mot de passe, tableau de bord et paiements. Routes privées avec `ProtectedRoute`. |
| `supabase/migrations` | `profiles` (créé par un trigger à l'inscription), `payments` et `webhook_events`, toutes avec RLS. |
| `asaas-create-payment` | Un utilisateur authentifié crée une facture (Pix/boleto/carte). Crée le client Asaas à la première utilisation. |
| `asaas-webhook` | Valide le jeton Asaas, ignore les événements en double et met à jour le statut du paiement. |
| `send-email` | Envoie les e-mails de bienvenue et de confirmation de paiement. Usage interne (exige la service role). |
| `auth-email-hook` | *Send Email Hook* de Supabase Auth : confirmation d'inscription et récupération du mot de passe via Resend. |

Choix de sécurité :

- Le navigateur ne connaît que `VITE_SUPABASE_URL` et la clé anon. Les clés Asaas et Resend et la service role restent uniquement dans les Edge Functions.
- `payments` et `webhook_events` n'ont aucune politique d'écriture : seule la service role écrit. L'utilisateur ne peut lire que ses propres factures.
- `profiles` : l'utilisateur ne modifie que `full_name` et `cpf_cnpj` (droit par colonne). `asaas_customer_id` n'est écrit que par le serveur.
- **Carte bancaire :** le paiement se fait sur la page de facture hébergée par Asaas (`invoiceUrl`) ; les données de carte ne passent donc jamais par votre serveur.
- **Webhook :** exige l'en-tête `asaas-access-token` (comparaison en temps constant). Chaque événement est enregistré dans `webhook_events` (clé unique sur l'`id` de l'événement). Un événement déjà traité reçoit un `200` sans être retraité. Si le traitement échoue, la réponse est `500` et Asaas réessaie.

## 1. Exécution en local

```bash
npm install
cp .env.example .env      # renseignez VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY
npm run dev               # http://localhost:8080
npm run typecheck && npm run lint && npm run build
```

## 2. Supabase

1. Créez un projet sur supabase.com et notez l'URL et la clé anon (*Project Settings → API*).
2. Installez la CLI et liez le projet :
   ```bash
   supabase login
   supabase link --project-ref VOTRE_PROJECT_REF
   supabase db push          # applique les migrations
   ```
3. *Authentication → URL Configuration* : définissez la **Site URL** (`https://app.votredomaine.com`) et ajoutez `https://app.votredomaine.com/**` dans **Redirect URLs**. Sans cela, les liens de confirmation et de récupération ne reviennent pas vers l'application.
4. *Authentication → Providers → Email* : laissez *Confirm email* activé.

## 3. Resend (e-mails)

1. Sur resend.com, ajoutez et **vérifiez votre domaine** (enregistrements DNS SPF et DKIM). Sans domaine vérifié, vous ne pouvez écrire qu'à votre propre adresse.
2. Créez une clé API et utilisez un expéditeur de ce domaine dans `EMAIL_FROM`.
3. Activez le hook d'e-mail d'authentification : *Authentication → Hooks → Send Email* → type **HTTPS** → URL `https://VOTRE_PROJECT_REF.supabase.co/functions/v1/auth-email-hook` → **Generate secret** et copiez la valeur (`v1,whsec_...`) dans `SEND_EMAIL_HOOK_SECRET`.

> Le bloc `[auth.hook.send_email]` de `config.toml` ne vaut que pour l'environnement local (`supabase start`). Sur le projet hébergé, la configuration se fait dans le tableau de bord, comme ci-dessus.

## 4. Asaas

1. Créez un compte et utilisez le **sandbox** (`ASAAS_ENV=sandbox`) jusqu'à validation complète. Générez la clé API dans *Integrações*.
2. Choisissez un `ASAAS_WEBHOOK_TOKEN` aléatoire et long, par exemple `openssl rand -hex 32`.
3. Dans *Integrações → Webhooks*, créez un webhook :
   - **URL :** `https://VOTRE_PROJECT_REF.supabase.co/functions/v1/asaas-webhook`
   - **Jeton d'authentification :** le même `ASAAS_WEBHOOK_TOKEN`
   - **Événements :** `PAYMENT_CONFIRMED`, `PAYMENT_RECEIVED`, `PAYMENT_OVERDUE`, `PAYMENT_REFUNDED`, `PAYMENT_DELETED`, `PAYMENT_CREDIT_CARD_CAPTURE_REFUSED`, `PAYMENT_REPROVED_BY_RISK_ANALYSIS`
4. Pour la production : utilisez une clé API de production et `ASAAS_ENV=production`.

## 5. Secrets et déploiement des Edge Functions

```bash
cp supabase/.env.example supabase/.env     # renseignez les valeurs (fichier ignoré par Git)
supabase secrets set --env-file supabase/.env
supabase functions deploy asaas-create-payment
supabase functions deploy asaas-webhook
supabase functions deploy send-email
supabase functions deploy auth-email-hook
```

L'authentification de chaque fonction est définie dans `supabase/config.toml` (`verify_jwt`) : le webhook et le hook d'e-mail valident un jeton/une signature dans leur propre code, et `send-email` vérifie la service role dans le code.

## 6. Déploiement sur Easypanel (Hostinger)

1. Poussez ce dépôt sur GitHub.
2. Dans Easypanel : **Create Project → + Service → App**.
3. **Source :** GitHub, dépôt et branche principale. **Build :** *Dockerfile* (chemin `Dockerfile`).
4. **Variables de build :** définissez `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` comme *build args* ou variables d'environnement, selon votre version d'Easypanel. Elles sont intégrées au bundle **au moment du build** : si vous changez une valeur, redéployez. Si vous voyez `undefined` ou une page blanche avec une erreur de variables, c'est ici qu'il faut regarder.
5. **Port du conteneur :** `80`.
6. **Domains :** ajoutez `app.votredomaine.com` et activez HTTPS (Let's Encrypt). Dans le DNS (Hostinger, si le domaine y est), créez un enregistrement **A** vers l'IP du VPS et attendez la propagation. Les ports 80 et 443 doivent être ouverts.
7. Facultatif : activez le déploiement automatique à chaque push.
8. Vérifiez `https://app.votredomaine.com/healthz` (doit répondre `ok`) et rechargez une route interne comme `/dashboard` (doit s'ouvrir, sans 404).

Tester l'image en local :

```bash
docker build -t saas-model \
  --build-arg VITE_SUPABASE_URL=https://VOTRE.supabase.co \
  --build-arg VITE_SUPABASE_ANON_KEY=VOTRE_ANON_KEY .
docker run --rm -p 8080:80 saas-model
```

## Liste de contrôle avant la production

- [ ] Domaine vérifié dans Resend et `EMAIL_FROM` sur le même domaine
- [ ] Site URL et Redirect URLs de Supabase pointant vers le domaine final
- [ ] `ASAAS_ENV=production` avec une clé API de production et le webhook enregistré
- [ ] Paiement de test de bout en bout dans le sandbox (Pix, boleto et carte) et e-mail reçu
- [ ] Le renvoi du même événement depuis le tableau de bord Asaas n'envoie pas un second e-mail
- [ ] Consulter le Security Advisor de Supabase

## Limites connues

- Le webhook traite un événement à la fois. Si Asaas livre le **même** événement dans deux requêtes simultanées, les deux peuvent le traiter. L'effet est sans conséquence (les mises à jour de statut sont idempotentes et l'e-mail n'est envoyé que tant que `paid_email_sent_at` est vide), mais ce n'est pas un verrou strict.
- Nginx n'a pas de CSP ; adaptez-en une à votre domaine si vous voulez des en-têtes plus stricts.
- L'e-mail de changement d'adresse (`email_change`) dans le hook est une implémentation basique ; testez ce flux avant de vous y fier.

## Licence

Distribué sous licence MIT. Voir le fichier [LICENSE](LICENSE).

## Auteur

Créé par [DennisOSodre](https://github.com/DennisOSodre), avec l'aide de Claude Code. Les suggestions et contributions sont les bienvenues via les issues et les pull requests.
