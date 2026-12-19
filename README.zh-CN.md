[🇧🇷 Português](README.md) · [🇺🇸 English](README.en.md) · [🇫🇷 Français](README.fr.md) · [🇪🇸 Español](README.es.md) · [🇩🇪 Deutsch](README.de.md) · [🇮🇹 Italiano](README.it.md) · **🇨🇳 中文**

# SaaS Model

SaaS 基础模板：前端使用 **React + Vite + TypeScript + Tailwind + shadcn/ui**，后端使用 **Supabase**（身份认证、带 RLS 的数据库、Edge Functions），使用 **Asaas** 收款（Pix、boleto 和信用卡），使用 **Resend** 发送事务性邮件。通过 Docker + Nginx 部署到 **Easypanel**（Hostinger VPS）。

## 工作原理

| 部分 | 作用 |
|---|---|
| `src/` | React 应用：登录、注册、找回密码、控制台和支付。私有路由由 `ProtectedRoute` 保护。 |
| `supabase/migrations` | `profiles`（注册时由触发器创建）、`payments` 和 `webhook_events`，均启用 RLS。 |
| `asaas-create-payment` | 已登录用户创建收款（Pix/boleto/信用卡）。首次使用时在 Asaas 创建客户。 |
| `asaas-webhook` | 校验 Asaas 令牌，忽略重复事件，并更新支付状态。 |
| `send-email` | 发送欢迎邮件和支付确认邮件。仅限内部使用（需要 service role）。 |
| `auth-email-hook` | Supabase Auth 的 *Send Email Hook*：通过 Resend 发送注册确认和找回密码邮件。 |

安全设计：

- 浏览器只知道 `VITE_SUPABASE_URL` 和 anon 密钥。Asaas、Resend 的密钥以及 service role 只存在于 Edge Functions 中。
- `payments` 和 `webhook_events` 没有写入策略：只有 service role 可以写入。用户只能读取自己的收款记录。
- `profiles`：用户只能修改 `full_name` 和 `cpf_cnpj`（按列授权）。`asaas_customer_id` 仅由服务器写入。
- **信用卡：** 支付在 Asaas 托管的账单页面（`invoiceUrl`）完成，因此卡片信息不会经过你的服务器。
- **Webhook：** 要求请求头 `asaas-access-token`（恒定时间比较）。每个事件都会存入 `webhook_events`（以事件 `id` 为唯一键）。已处理过的事件返回 `200`，不会重复处理。处理失败时返回 `500`，Asaas 会重试。

## 1. 本地运行

```bash
npm install
cp .env.example .env      # 填写 VITE_SUPABASE_URL 和 VITE_SUPABASE_ANON_KEY
npm run dev               # http://localhost:8080
npm run typecheck && npm run lint && npm run build
```

## 2. Supabase

1. 在 supabase.com 创建项目，记下 URL 和 anon 密钥（*Project Settings → API*）。
2. 安装 CLI 并关联项目：
   ```bash
   supabase login
   supabase link --project-ref 你的_PROJECT_REF
   supabase db push          # 应用数据库迁移
   ```
3. *Authentication → URL Configuration*：设置 **Site URL**（`https://app.你的域名.com`），并在 **Redirect URLs** 中添加 `https://app.你的域名.com/**`。否则确认和找回密码的链接无法返回应用。
4. *Authentication → Providers → Email*：保持开启 *Confirm email*。

## 3. Resend（邮件）

1. 在 resend.com 添加并**验证你的域名**（SPF 和 DKIM 的 DNS 记录）。未验证域名时，只能发送到你自己的邮箱。
2. 创建 API key，并在 `EMAIL_FROM` 中使用该域名下的发件地址。
3. 启用认证邮件 hook：*Authentication → Hooks → Send Email* → 类型选 **HTTPS** → URL 填 `https://你的_PROJECT_REF.supabase.co/functions/v1/auth-email-hook` → 点击 **Generate secret**，把值（`v1,whsec_...`）填入 `SEND_EMAIL_HOOK_SECRET`。

> `config.toml` 中的 `[auth.hook.send_email]` 仅适用于本地环境（`supabase start`）。托管项目请使用上面的控制台配置。

## 4. Asaas

1. 创建账号，并在全部验证通过之前使用**沙盒**（`ASAAS_ENV=sandbox`）。在 *Integrações* 中生成 API key。
2. 设置一个足够长的随机 `ASAAS_WEBHOOK_TOKEN`，例如 `openssl rand -hex 32`。
3. 在 *Integrações → Webhooks* 中创建 webhook：
   - **URL：** `https://你的_PROJECT_REF.supabase.co/functions/v1/asaas-webhook`
   - **认证令牌：** 与 `ASAAS_WEBHOOK_TOKEN` 相同
   - **事件：** `PAYMENT_CONFIRMED`、`PAYMENT_RECEIVED`、`PAYMENT_OVERDUE`、`PAYMENT_REFUNDED`、`PAYMENT_DELETED`、`PAYMENT_CREDIT_CARD_CAPTURE_REFUSED`、`PAYMENT_REPROVED_BY_RISK_ANALYSIS`
4. 上线生产环境：换成生产环境的 API key，并设置 `ASAAS_ENV=production`。

## 5. Edge Functions 密钥与部署

```bash
cp supabase/.env.example supabase/.env     # 填写各项值（该文件已被 Git 忽略）
supabase secrets set --env-file supabase/.env
supabase functions deploy asaas-create-payment
supabase functions deploy asaas-webhook
supabase functions deploy send-email
supabase functions deploy auth-email-hook
```

每个函数的认证方式在 `supabase/config.toml` 中（`verify_jwt`）：webhook 和邮件 hook 在各自代码中校验令牌/签名，`send-email` 在代码中校验 service role。

## 6. 部署到 Easypanel（Hostinger）

1. 将此仓库推送到 GitHub。
2. 在 Easypanel 中：**Create Project → + Service → App**。
3. **Source：** GitHub、仓库和主分支。**Build：** *Dockerfile*（路径 `Dockerfile`）。
4. **构建变量：** 根据你的 Easypanel 版本，将 `VITE_SUPABASE_URL` 和 `VITE_SUPABASE_ANON_KEY` 设置为 *build args* 或环境变量。它们会在**构建时**写入前端包：修改后需要重新部署。如果看到 `undefined`，或页面空白并提示变量错误，请先检查这里。
5. **容器端口：** `80`。
6. **Domains：** 添加 `app.你的域名.com` 并启用 HTTPS（Let's Encrypt）。在 DNS 中（如果域名在 Hostinger），创建指向 VPS IP 的 **A** 记录并等待生效。80 和 443 端口必须开放。
7. 可选：启用每次 push 自动部署。
8. 访问 `https://app.你的域名.com/healthz`（应返回 `ok`），并刷新一个内部路由如 `/dashboard`（应正常打开，不出现 404）。

在本地测试镜像：

```bash
docker build -t saas-model \
  --build-arg VITE_SUPABASE_URL=https://你的.supabase.co \
  --build-arg VITE_SUPABASE_ANON_KEY=你的_ANON_KEY .
docker run --rm -p 8080:80 saas-model
```

## 上线前检查清单

- [ ] 域名已在 Resend 验证，且 `EMAIL_FROM` 使用同一域名
- [ ] Supabase 的 Site URL 和 Redirect URLs 指向最终域名
- [ ] `ASAAS_ENV=production`，使用生产 API key 并已注册 webhook
- [ ] 在沙盒中完成端到端测试支付（Pix、boleto 和信用卡）并收到邮件
- [ ] 在 Asaas 控制台重发同一事件不会产生第二封邮件
- [ ] 检查 Supabase Security Advisor

## 已知限制

- Webhook 一次处理一个事件。如果 Asaas 在两个并发请求中投递**同一个**事件，两者都可能处理它。影响无害（状态更新是幂等的，只有在 `paid_email_sent_at` 为空时才发送邮件），但这不是严格的锁。
- Nginx 未配置 CSP；如需更严格的响应头，请按你的域名自行配置。
- hook 中的更改邮箱邮件（`email_change`）只是基础实现；使用前请测试该流程。

## 许可证

基于 MIT 许可证发布，详见 [LICENSE](LICENSE) 文件。

## 作者

由 [DennisOSodre](https://github.com/DennisOSodre) 在 Claude Code 的协助下创建。欢迎通过 issue 和 pull request 提出建议与贡献。
