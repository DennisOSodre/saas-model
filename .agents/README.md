# .agents

Instruções para agentes de IA (Claude Code, Codex e similares) trabalharem neste repositório.
Cada pasta em `skills/` tem um `SKILL.md` com o contexto e as regras de uma área do projeto.

| Skill | Quando usar |
|---|---|
| [`project-guide`](skills/project-guide/SKILL.md) | Sempre primeiro: mapa do projeto, comandos e regras gerais. |
| [`react-frontend`](skills/react-frontend/SKILL.md) | Telas, formulários, rotas, auth e componentes shadcn/ui. |
| [`supabase-database`](skills/supabase-database/SKILL.md) | Migrations, RLS, grants e tipos do banco. |
| [`supabase-edge-functions`](skills/supabase-edge-functions/SKILL.md) | Criar, alterar, verificar e publicar Edge Functions (Deno). |
| [`asaas-payments`](skills/asaas-payments/SKILL.md) | Cobranças Pix, boleto e cartão; webhook e idempotência. |
| [`resend-emails`](skills/resend-emails/SKILL.md) | E-mails transacionais, templates e Send Email Hook. |
| [`deploy-easypanel`](skills/deploy-easypanel/SKILL.md) | Dockerfile, Nginx, variáveis de build e deploy no Easypanel. |
