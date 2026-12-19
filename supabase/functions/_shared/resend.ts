// Envio via API REST do Resend (https://resend.com/docs/api-reference/emails/send-email)

export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text?: string;
  /** Evita envio duplicado em retries (o Resend guarda a chave por 24h). */
  idempotencyKey?: string;
}

export async function sendEmail({ to, subject, html, text, idempotencyKey }: SendEmailInput): Promise<{ id: string }> {
  const apiKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("EMAIL_FROM");
  if (!apiKey || !from) throw new Error("RESEND_API_KEY e EMAIL_FROM precisam estar configurados");

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
    body: JSON.stringify({ from, to: [to], subject, html, text }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Resend ${res.status}: ${data?.message ?? "falha ao enviar e-mail"}`);
  return data as { id: string };
}
