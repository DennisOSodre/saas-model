// Send Email Hook do Supabase Auth: substitui o envio padrão por e-mails do Resend.
// Docs: https://supabase.com/docs/guides/auth/auth-hooks/send-email-hook
import { Webhook } from "npm:standardwebhooks@1.0.0";
import {
  genericActionEmail,
  otpEmail,
  recoveryEmail,
  signupConfirmationEmail,
  type Rendered,
} from "../_shared/email-templates.ts";
import { sendEmail } from "../_shared/resend.ts";

interface HookPayload {
  user: { id: string; email: string; new_email?: string; user_metadata?: { full_name?: string } };
  email_data: {
    token: string;
    token_hash: string;
    token_new: string;
    token_hash_new: string;
    redirect_to: string;
    email_action_type: "signup" | "recovery" | "magiclink" | "invite" | "email_change" | "reauthentication";
    site_url: string;
  };
}

const fail = (status: number, message: string) =>
  new Response(JSON.stringify({ error: { http_code: status, message } }), {
    status,
    headers: { "Content-Type": "application/json" },
  });

function verifyUrl(tokenHash: string, type: string, redirectTo: string) {
  const u = new URL(`${Deno.env.get("SUPABASE_URL")}/auth/v1/verify`);
  u.searchParams.set("token", tokenHash);
  u.searchParams.set("type", type);
  if (redirectTo) u.searchParams.set("redirect_to", redirectTo);
  return u.toString();
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return fail(405, "Método não permitido");

  // O Auth assina a requisição (Standard Webhooks). Sem assinatura válida, nada é enviado.
  const secret = (Deno.env.get("SEND_EMAIL_HOOK_SECRET") ?? "").replace("v1,whsec_", "");
  if (!secret) return fail(500, "SEND_EMAIL_HOOK_SECRET não configurado");

  const raw = await req.text();
  let payload: HookPayload;
  try {
    payload = new Webhook(secret).verify(raw, Object.fromEntries(req.headers)) as HookPayload;
  } catch {
    return fail(401, "Assinatura inválida");
  }

  const { user, email_data: d } = payload;
  const name = user.user_metadata?.full_name;
  const appUrl = Deno.env.get("APP_URL") ?? d.site_url;

  let to = user.email;
  let mail: Rendered;

  switch (d.email_action_type) {
    case "signup":
      mail = signupConfirmationEmail({ name, confirmUrl: verifyUrl(d.token_hash, "signup", d.redirect_to || `${appUrl}/dashboard`) });
      break;
    case "recovery":
      mail = recoveryEmail({ resetUrl: verifyUrl(d.token_hash, "recovery", d.redirect_to || `${appUrl}/reset-password`) });
      break;
    case "magiclink":
      mail = genericActionEmail({
        subject: "Seu link de acesso",
        title: "Entrar na sua conta",
        text: "Clique no botão para entrar. O link expira em breve.",
        label: "Entrar",
        url: verifyUrl(d.token_hash, "magiclink", d.redirect_to),
      });
      break;
    case "invite":
      mail = genericActionEmail({
        subject: "Você foi convidado(a)",
        title: "Convite para a plataforma",
        text: "Você recebeu um convite. Clique no botão para aceitar e criar sua conta.",
        label: "Aceitar convite",
        url: verifyUrl(d.token_hash, "invite", d.redirect_to),
      });
      break;
    case "email_change":
      // Com "secure email change", o Auth envia um e-mail para cada endereço (atual e novo).
      to = user.new_email ?? user.email;
      mail = genericActionEmail({
        subject: "Confirme a alteração de e-mail",
        title: "Alteração de e-mail",
        text: "Confirme a alteração do e-mail da sua conta.",
        label: "Confirmar alteração",
        url: verifyUrl(d.token_hash_new || d.token_hash, "email_change", d.redirect_to),
      });
      break;
    case "reauthentication":
      mail = otpEmail({ code: d.token });
      break;
    default:
      return fail(400, `Tipo de e-mail não suportado: ${d.email_action_type}`);
  }

  try {
    await sendEmail({ to, ...mail });
  } catch (e) {
    console.error("auth-email-hook", e);
    return fail(500, "Falha ao enviar e-mail");
  }
  return new Response(JSON.stringify({}), { status: 200, headers: { "Content-Type": "application/json" } });
});
