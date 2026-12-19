[🇧🇷 Português](README.md) · [🇺🇸 English](README.en.md) · [🇫🇷 Français](README.fr.md) · **🇪🇸 Español** · [🇩🇪 Deutsch](README.de.md) · [🇮🇹 Italiano](README.it.md) · [🇨🇳 中文](README.zh-CN.md)

# SaaS Model

Plantilla base para un SaaS: **React + Vite + TypeScript + Tailwind + shadcn/ui** en el frontend, **Supabase** (autenticación, base de datos con RLS, Edge Functions), cobros con **Asaas** (Pix, boleto y tarjeta de crédito) y correos transaccionales con **Resend**. Despliegue con Docker + Nginx en **Easypanel** (VPS de Hostinger).

## Cómo funciona

| Parte | Qué hace |
|---|---|
| `src/` | App React: inicio de sesión, registro, recuperación de contraseña, panel y pagos. Rutas privadas con `ProtectedRoute`. |
| `supabase/migrations` | `profiles` (creado por un trigger al registrarse), `payments` y `webhook_events`, todas con RLS. |
| `asaas-create-payment` | Un usuario autenticado crea un cobro (Pix/boleto/tarjeta). Crea el cliente en Asaas la primera vez. |
| `asaas-webhook` | Valida el token de Asaas, ignora eventos duplicados y actualiza el estado del pago. |
| `send-email` | Envía los correos de bienvenida y de pago confirmado. Uso interno (exige la service role). |
| `auth-email-hook` | *Send Email Hook* de Supabase Auth: confirmación de registro y recuperación de contraseña mediante Resend. |

Decisiones de seguridad:

- El navegador solo conoce `VITE_SUPABASE_URL` y la clave anon. Las claves de Asaas y Resend y la service role viven únicamente en las Edge Functions.
- `payments` y `webhook_events` no tienen políticas de escritura: solo la service role escribe. El usuario solo lee sus propios cobros.
- `profiles`: el usuario edita únicamente `full_name` y `cpf_cnpj` (permiso por columna). `asaas_customer_id` solo lo escribe el servidor.
- **Tarjeta:** el pago se hace en la página de factura de Asaas (`invoiceUrl`), por lo que los datos de la tarjeta nunca pasan por tu servidor.
- **Webhook:** exige el encabezado `asaas-access-token` (comparación en tiempo constante). Cada evento se guarda en `webhook_events` (clave única en el `id` del evento). Un evento ya procesado recibe `200` sin reprocesarse. Si el procesamiento falla, responde `500` y Asaas reintenta.

## 1. Ejecución local

```bash
npm install
cp .env.example .env      # completa VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY
npm run dev               # http://localhost:8080
npm run typecheck && npm run lint && npm run build
```

## 2. Supabase

1. Crea un proyecto en supabase.com y anota la URL y la clave anon (*Project Settings → API*).
2. Instala la CLI y vincula el proyecto:
   ```bash
   supabase login
   supabase link --project-ref TU_PROJECT_REF
   supabase db push          # aplica las migraciones
   ```
3. *Authentication → URL Configuration*: define la **Site URL** (`https://app.tudominio.com`) y añade `https://app.tudominio.com/**` en **Redirect URLs**. Sin esto, los enlaces de confirmación y recuperación no vuelven a la app.
4. *Authentication → Providers → Email*: mantén *Confirm email* activado.

## 3. Resend (correos)

1. En resend.com, añade y **verifica tu dominio** (registros DNS SPF y DKIM). Sin dominio verificado solo puedes enviar a tu propio correo.
2. Crea una API key y usa un remitente de ese dominio en `EMAIL_FROM`.
3. Activa el hook de correo de autenticación: *Authentication → Hooks → Send Email* → tipo **HTTPS** → URL `https://TU_PROJECT_REF.supabase.co/functions/v1/auth-email-hook` → **Generate secret** y copia el valor (`v1,whsec_...`) en `SEND_EMAIL_HOOK_SECRET`.

> El bloque `[auth.hook.send_email]` de `config.toml` vale para el entorno local (`supabase start`). En el proyecto alojado, la configuración es la del panel indicada arriba.

## 4. Asaas

1. Crea una cuenta y usa el **sandbox** (`ASAAS_ENV=sandbox`) hasta validar todo. Genera la API key en *Integrações*.
2. Define un `ASAAS_WEBHOOK_TOKEN` aleatorio y largo, por ejemplo `openssl rand -hex 32`.
3. En *Integrações → Webhooks*, crea un webhook:
   - **URL:** `https://TU_PROJECT_REF.supabase.co/functions/v1/asaas-webhook`
   - **Token de autenticación:** el mismo `ASAAS_WEBHOOK_TOKEN`
   - **Eventos:** `PAYMENT_CONFIRMED`, `PAYMENT_RECEIVED`, `PAYMENT_OVERDUE`, `PAYMENT_REFUNDED`, `PAYMENT_DELETED`, `PAYMENT_CREDIT_CARD_CAPTURE_REFUSED`, `PAYMENT_REPROVED_BY_RISK_ANALYSIS`
4. Para producción: cambia a una API key de producción y `ASAAS_ENV=production`.

## 5. Secretos y despliegue de las Edge Functions

```bash
cp supabase/.env.example supabase/.env     # completa los valores (el archivo lo ignora Git)
supabase secrets set --env-file supabase/.env
supabase functions deploy asaas-create-payment
supabase functions deploy asaas-webhook
supabase functions deploy send-email
supabase functions deploy auth-email-hook
```

La autenticación de cada función está en `supabase/config.toml` (`verify_jwt`): el webhook y el hook de correo validan un token/firma en su propio código, y `send-email` comprueba la service role en el código.

## 6. Despliegue en Easypanel (Hostinger)

1. Sube este repositorio a GitHub.
2. En Easypanel: **Create Project → + Service → App**.
3. **Source:** GitHub, repositorio y rama principal. **Build:** *Dockerfile* (ruta `Dockerfile`).
4. **Variables de build:** define `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` como *build args* o variables de entorno, según tu versión de Easypanel. Se incrustan en el bundle **en el momento del build**: si cambias un valor, vuelve a desplegar. Si ves `undefined` o una pantalla en blanco con error de variables, mira aquí.
5. **Puerto del contenedor:** `80`.
6. **Domains:** añade `app.tudominio.com` y activa HTTPS (Let's Encrypt). En el DNS (Hostinger, si el dominio está allí), crea un registro **A** hacia la IP del VPS y espera la propagación. Los puertos 80 y 443 deben estar abiertos.
7. Opcional: activa el despliegue automático en cada push.
8. Comprueba `https://app.tudominio.com/healthz` (debe responder `ok`) y recarga una ruta interna como `/dashboard` (debe abrir, sin 404).

Prueba la imagen en local:

```bash
docker build -t saas-model \
  --build-arg VITE_SUPABASE_URL=https://TU.supabase.co \
  --build-arg VITE_SUPABASE_ANON_KEY=TU_ANON_KEY .
docker run --rm -p 8080:80 saas-model
```

## Lista de verificación antes de producción

- [ ] Dominio verificado en Resend y `EMAIL_FROM` del mismo dominio
- [ ] Site URL y Redirect URLs de Supabase apuntando al dominio final
- [ ] `ASAAS_ENV=production` con API key de producción y el webhook registrado
- [ ] Pago de prueba de extremo a extremo en el sandbox (Pix, boleto y tarjeta) y correo recibido
- [ ] Reenviar el mismo evento desde el panel de Asaas no genera un segundo correo
- [ ] Revisar el Security Advisor de Supabase

## Limitaciones conocidas

- El webhook procesa un evento a la vez. Si Asaas entrega el **mismo** evento en dos solicitudes simultáneas, ambas pueden procesarlo. El efecto es inofensivo (las actualizaciones de estado son idempotentes y el correo solo se envía mientras `paid_email_sent_at` esté vacío), pero no es un bloqueo estricto.
- Nginx no tiene CSP; ajusta una a tu dominio si quieres encabezados más estrictos.
- El correo de cambio de e-mail (`email_change`) en el hook es una implementación básica; prueba ese flujo antes de usarlo.

## Licencia

Distribuido bajo la licencia MIT. Consulta el archivo [LICENSE](LICENSE).

## Autor

Creado por [DennisOSodre](https://github.com/DennisOSodre), con la ayuda de Claude Code. Las sugerencias y contribuciones son bienvenidas mediante issues y pull requests.
