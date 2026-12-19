**🇧🇷 Português** · [🇺🇸 English](README.en.md) · [🇫🇷 Français](README.fr.md) · [🇪🇸 Español](README.es.md) · [🇩🇪 Deutsch](README.de.md) · [🇮🇹 Italiano](README.it.md) · [🇨🇳 中文](README.zh-CN.md)

# SaaS Model

Modelo base de SaaS: **React + Vite + TypeScript + Tailwind + shadcn/ui** no frontend, **Supabase** (auth, banco com RLS, Edge Functions), cobranças com **Asaas** (Pix, boleto e cartão) e e-mails transacionais com **Resend**. Deploy com Docker + Nginx no **Easypanel** (VPS Hostinger).

## Como funciona

| Parte | O que faz |
|---|---|
| `src/` | App React: login, cadastro, recuperação de senha, dashboard e pagamentos. Rotas privadas com `ProtectedRoute`. |
| `supabase/migrations` | `profiles` (criado por trigger no cadastro), `payments` e `webhook_events`, todas com RLS. |
| `asaas-create-payment` | Usuário autenticado cria cobrança (Pix/boleto/cartão). Cria o cliente no Asaas na primeira vez. |
| `asaas-webhook` | Valida o token do Asaas, ignora eventos duplicados e atualiza o status do pagamento. |
| `send-email` | Envia e-mails de boas-vindas e pagamento confirmado. Uso interno (exige a service role). |
| `auth-email-hook` | *Send Email Hook* do Supabase Auth: confirmação de cadastro e recuperação de senha via Resend. |

Decisões de segurança:

- O navegador só conhece `VITE_SUPABASE_URL` e a chave anon. Chaves do Asaas, do Resend e a service role ficam só nas Edge Functions.
- `payments` e `webhook_events` não têm policy de escrita: só a service role escreve. O usuário só lê as próprias cobranças.
- `profiles`: o usuário edita apenas `full_name` e `cpf_cnpj` (grant por coluna). `asaas_customer_id` só é gravado pelo servidor.
- **Cartão:** o pagamento é feito na página de fatura do Asaas (`invoiceUrl`), então os dados do cartão nunca passam pelo seu servidor.
- **Webhook:** exige o header `asaas-access-token` (comparação em tempo constante). Cada evento é gravado em `webhook_events` (chave única no `id` do evento). Um evento já processado responde `200` sem reprocessar. Se o processamento falha, responde `500` e o Asaas reenvia.

## 1. Rodando localmente

```bash
npm install
cp .env.example .env      # preencha VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY
npm run dev               # http://localhost:8080
npm run typecheck && npm run lint && npm run build
```

## 2. Supabase

1. Crie um projeto em supabase.com e anote a URL e a chave anon (*Project Settings → API*).
2. Instale a CLI e vincule o projeto:
   ```bash
   supabase login
   supabase link --project-ref SEU_PROJECT_REF
   supabase db push          # aplica as migrations
   ```
3. *Authentication → URL Configuration*: defina **Site URL** (`https://app.seudominio.com`) e adicione em **Redirect URLs** `https://app.seudominio.com/**`. Sem isso, os links de confirmação e de recuperação não voltam para o app.
4. *Authentication → Providers → Email*: mantenha *Confirm email* ligado.

## 3. Resend (e-mails)

1. Em resend.com, adicione e **verifique seu domínio** (registros SPF e DKIM no DNS). Sem domínio verificado, só é possível enviar para o seu próprio e-mail.
2. Crie uma API key e use um remetente desse domínio em `EMAIL_FROM`.
3. Ligue o hook de e-mail de autenticação: *Authentication → Hooks → Send Email* → tipo **HTTPS** → URL `https://SEU_PROJECT_REF.supabase.co/functions/v1/auth-email-hook` → **Generate secret** e copie o valor (`v1,whsec_...`) para `SEND_EMAIL_HOOK_SECRET`.

> O bloco `[auth.hook.send_email]` do `config.toml` vale para o ambiente local (`supabase start`). No projeto hospedado, a configuração é a do painel acima.

## 4. Asaas

1. Crie uma conta e use o **sandbox** (`ASAAS_ENV=sandbox`) até validar tudo. Gere a API key em *Integrações*.
2. Defina um `ASAAS_WEBHOOK_TOKEN` aleatório e longo, por exemplo `openssl rand -hex 32`.
3. Em *Integrações → Webhooks*, crie um webhook:
   - **URL:** `https://SEU_PROJECT_REF.supabase.co/functions/v1/asaas-webhook`
   - **Token de autenticação:** o mesmo `ASAAS_WEBHOOK_TOKEN`
   - **Eventos:** `PAYMENT_CONFIRMED`, `PAYMENT_RECEIVED`, `PAYMENT_OVERDUE`, `PAYMENT_REFUNDED`, `PAYMENT_DELETED`, `PAYMENT_CREDIT_CARD_CAPTURE_REFUSED`, `PAYMENT_REPROVED_BY_RISK_ANALYSIS`
4. Para ir à produção: troque a API key por uma de produção e `ASAAS_ENV=production`.

## 5. Segredos e deploy das Edge Functions

```bash
cp supabase/.env.example supabase/.env     # preencha os valores (o arquivo é ignorado pelo Git)
supabase secrets set --env-file supabase/.env
supabase functions deploy asaas-create-payment
supabase functions deploy asaas-webhook
supabase functions deploy send-email
supabase functions deploy auth-email-hook
```

A autenticação de cada função está no `supabase/config.toml` (`verify_jwt`): o webhook e o hook de e-mail validam por token/assinatura no próprio código, e `send-email` confere a service role no código.

## 6. Deploy no Easypanel (Hostinger)

1. Suba este repositório no GitHub.
2. No Easypanel: **Create Project → + Service → App**.
3. **Source:** GitHub, repositório e branch principal. **Build:** *Dockerfile* (caminho `Dockerfile`).
4. **Variáveis de build:** defina `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` como *build args*, ou como variáveis de ambiente, conforme a sua versão do Easypanel. Elas são embutidas no bundle **na hora do build**: se mudar o valor, faça novo deploy. Se aparecer `undefined` ou a tela ficar em branco com erro de variáveis, é aqui.
5. **Porta do container:** `80`.
6. **Domains:** adicione `app.seudominio.com` e ative HTTPS (Let's Encrypt). No DNS (Hostinger, se o domínio estiver lá), crie um registro **A** apontando para o IP da VPS e aguarde a propagação. As portas 80 e 443 precisam estar abertas.
7. Opcional: ative o deploy automático a cada push.
8. Confira `https://app.seudominio.com/healthz` (deve responder `ok`) e recarregue uma rota interna como `/dashboard` (deve abrir, sem 404).

Teste a imagem localmente:

```bash
docker build -t saas-model \
  --build-arg VITE_SUPABASE_URL=https://SEU.supabase.co \
  --build-arg VITE_SUPABASE_ANON_KEY=SUA_ANON_KEY .
docker run --rm -p 8080:80 saas-model
```

## Checklist antes de ir para produção

- [ ] Domínio verificado no Resend e `EMAIL_FROM` do mesmo domínio
- [ ] Site URL e Redirect URLs do Supabase apontando para o domínio final
- [ ] `ASAAS_ENV=production` com API key de produção e webhook cadastrado
- [ ] Pagamento de teste ponta a ponta no sandbox (Pix, boleto e cartão) e e-mail recebido
- [ ] Reenvio do mesmo evento no painel do Asaas não gera segundo e-mail
- [ ] Revisar o Security Advisor do Supabase

## Limitações conhecidas

- O webhook processa um evento por vez. Se o Asaas entregar o **mesmo** evento em duas requisições simultâneas, ambas podem processar. O efeito é inofensivo (o status é idempotente e o e-mail só é enviado se `paid_email_sent_at` estiver vazio), mas não é um lock estrito.
- Não há CSP no Nginx; ajuste ao seu domínio se quiser endurecer os cabeçalhos.
- O e-mail de troca de e-mail (`email_change`) no hook é uma implementação básica; teste o fluxo se for usá-lo.

## Licença

Distribuído sob a licença MIT. Veja o arquivo [LICENSE](LICENSE).

## Autor

**Dennis Sodré**

Especialista em Manutenção Elétrica Industrial, com mais de 10 anos de experiência em sistemas de potência, gestão de ativos, confiabilidade e operações industriais. Apaixonado por análise de dados, inteligência artificial, automação e pela criação de soluções digitais práticas para desafios reais da indústria.

Atualmente foca no desenvolvimento de aplicações SaaS, agentes de IA, soluções de automação de negócios e plataformas orientadas a dados, usando tecnologias modernas. Meu objetivo é aproximar as Operações Industriais da Tecnologia, criando soluções que melhorem a eficiência, a tomada de decisão e a gestão de ativos.

- GitHub: [@DennisOSodre](https://github.com/DennisOSodre)
- LinkedIn: [in/dennisosodre](https://www.linkedin.com/in/dennisosodre)
- Instagram: [@dennis.abrahao](https://www.instagram.com/dennis.abrahao)

Este modelo foi criado com o apoio do Claude Code. Sugestões e contribuições são bem-vindas por issues e pull requests.
