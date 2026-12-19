// Webhook do Asaas: valida o token, ignora eventos duplicados e atualiza o pagamento.
// Configure no Asaas: URL = https://<projeto>.supabase.co/functions/v1/asaas-webhook
// e "Token de autenticação" = valor de ASAAS_WEBHOOK_TOKEN.
import { paymentConfirmedEmail } from "../_shared/email-templates.ts";
import { sendEmail } from "../_shared/resend.ts";
import { createAdminClient, timingSafeEqual } from "../_shared/supabase-admin.ts";

type Status = "PENDING" | "RECEIVED" | "CONFIRMED" | "OVERDUE" | "REFUNDED" | "CANCELED" | "FAILED";

const EVENT_TO_STATUS: Record<string, Status> = {
  PAYMENT_CONFIRMED: "CONFIRMED",
  PAYMENT_RECEIVED: "RECEIVED",
  PAYMENT_OVERDUE: "OVERDUE",
  PAYMENT_REFUNDED: "REFUNDED",
  PAYMENT_DELETED: "CANCELED",
  PAYMENT_CREDIT_CARD_CAPTURE_REFUSED: "FAILED",
  PAYMENT_REPROVED_BY_RISK_ANALYSIS: "FAILED",
};

const isPaid = (s: string) => s === "RECEIVED" || s === "CONFIRMED";
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return reply({ error: "Método não permitido" }, 405);

  // 1) Autenticação: o Asaas envia o token no header "asaas-access-token".
  const expected = Deno.env.get("ASAAS_WEBHOOK_TOKEN");
  if (!expected) {
    console.error("ASAAS_WEBHOOK_TOKEN não configurado");
    return reply({ error: "Servidor mal configurado" }, 500);
  }
  if (!timingSafeEqual(req.headers.get("asaas-access-token") ?? "", expected)) {
    return reply({ error: "Não autorizado" }, 401);
  }

  const event = await req.json().catch(() => null);
  if (!event || typeof event.id !== "string" || typeof event.event !== "string") {
    return reply({ error: "Payload inválido" }, 400);
  }

  const admin = createAdminClient();

  try {
    // 2) Idempotência: a chave primária em event_id rejeita o segundo insert.
    const { error: insertError } = await admin
      .from("webhook_events")
      .insert({ event_id: event.id, event_type: event.event, payload: event });

    if (insertError) {
      if (insertError.code !== "23505") throw insertError; // 23505 = unique_violation
      const { data: existing } = await admin
        .from("webhook_events")
        .select("processed_at")
        .eq("event_id", event.id)
        .single();
      // Já processado: responde 200 para o Asaas parar de reenviar.
      if (existing?.processed_at) return reply({ received: true, duplicate: true });
      // Recebido mas não concluído (falha anterior): reprocessa abaixo.
    }

    // 3) Processa
    await handleEvent(admin, event);

    await admin.from("webhook_events").update({ processed_at: new Date().toISOString() }).eq("event_id", event.id);
    return reply({ received: true });
  } catch (e) {
    console.error("asaas-webhook", event.id, e);
    // 500 faz o Asaas tentar de novo; o evento não foi marcado como processado.
    return reply({ error: "Erro ao processar o evento" }, 500);
  }
});

// deno-lint-ignore no-explicit-any
async function handleEvent(admin: ReturnType<typeof createAdminClient>, event: any) {
  const newStatus = EVENT_TO_STATUS[event.event];
  const asaasPaymentId: string | undefined = event.payment?.id;
  if (!newStatus || !asaasPaymentId) return; // evento que não nos interessa

  const { data: payment, error } = await admin
    .from("payments")
    .select("id, user_id, status, value, method, paid_at, paid_email_sent_at")
    .eq("asaas_payment_id", asaasPaymentId)
    .maybeSingle();
  if (error) throw error;
  if (!payment) return; // cobrança que não foi criada por este app

  // Eventos podem chegar fora de ordem: nunca rebaixa RECEIVED para CONFIRMED.
  const status: Status = payment.status === "RECEIVED" && newStatus === "CONFIRMED" ? "RECEIVED" : newStatus;

  const update: Record<string, unknown> = { status };
  if (isPaid(status) && !payment.paid_at) {
    update.paid_at = event.payment.paymentDate ?? event.payment.clientPaymentDate ?? new Date().toISOString();
  }
  const { error: updateError } = await admin.from("payments").update(update).eq("id", payment.id);
  if (updateError) throw updateError;

  // E-mail de confirmação: uma única vez por cobrança (cartão gera CONFIRMED e depois RECEIVED).
  if (isPaid(status) && !payment.paid_email_sent_at) {
    const { data: profile } = await admin.from("profiles").select("email, full_name").eq("id", payment.user_id).single();
    if (profile?.email) {
      const mail = paymentConfirmedEmail({
        name: profile.full_name,
        value: Number(payment.value),
        method: payment.method,
        appUrl: Deno.env.get("APP_URL") ?? "",
      });
      await sendEmail({ to: profile.email, ...mail, idempotencyKey: `payment-confirmed/${asaasPaymentId}` });
      await admin.from("payments").update({ paid_email_sent_at: new Date().toISOString() }).eq("id", payment.id);
    }
  }
}
