---
name: deploy-easypanel
description: Use para build e deploy do frontend: Dockerfile multi-stage, Nginx, variáveis VITE_* em tempo de build, domínio e HTTPS no Easypanel (VPS Hostinger) e diagnóstico de problemas.
---

# Deploy (Docker + Nginx no Easypanel)

## Arquivos

- `Dockerfile` — estágio 1 `node:22-alpine` (`npm ci` + `npm run build`), estágio 2 `nginx:1.27-alpine` servindo `/usr/share/nginx/html`. Porta **80**.
- `nginx.conf` — fallback de SPA (`try_files $uri /index.html`), cache longo e imutável em `/assets/`, `index.html` sem cache, gzip, cabeçalhos de segurança e `/healthz`.
- `.dockerignore` — exclui `node_modules`, `.git`, `.env*` (exceto `.env.example`) e `supabase/`.

## Variáveis de build

`VITE_*` são **embutidas no bundle no build**. Cada uma precisa de `ARG` + `ENV` no estágio de build, antes de `npm run build`. No Easypanel, defina-as como build args (ou variáveis de ambiente, conforme a versão). Mudou o valor → novo deploy.

Nunca copie `.env` para a imagem. Segredos de servidor ficam nas Edge Functions, não aqui.

## Passos no Easypanel

1. Criar projeto → serviço **App** → fonte GitHub (branch principal) → build por **Dockerfile**.
2. Porta do container: `80`.
3. Domains: adicionar o domínio e ativar HTTPS (Let's Encrypt). DNS com registro **A** para o IP da VPS; portas 80/443 abertas.
4. Opcional: deploy automático por push.
5. Conferir `/healthz` (responde `ok`) e recarregar uma rota interna (ex.: `/dashboard`).

## Diagnóstico

| Sintoma | Causa provável |
|---|---|
| 404 ao recarregar rota | faltou o `try_files` do SPA |
| Erro de variáveis inválidas / tela branca | `VITE_*` não passadas no build |
| `undefined` no app | variável sem prefixo `VITE_` ou sem `ARG`/`ENV` |
| Certificado não emite | DNS não propagou ou portas 80/443 bloqueadas |
| Build sem memória | aumentar RAM/swap da VPS ou buildar em CI |

## Testar a imagem localmente

```bash
docker build -t saas-model \
  --build-arg VITE_SUPABASE_URL=https://SEU.supabase.co \
  --build-arg VITE_SUPABASE_ANON_KEY=SUA_ANON_KEY .
docker run --rm -p 8080:80 saas-model
```

Faça snapshot da VPS antes de mudanças grandes de infraestrutura.
