// E-mails transacionais via Resend. Uso INTERNO (servidor-a-servidor):
// exige "Authorization: Bearer <SERVICE_ROLE_KEY>".
//
// POST { "template": "welcome" | "payment-confirmed", "to": "...", "data": { ... } }
import { z } from "npm:zod@3";
import { corsHeaders, json } from "../_shared/cors.ts";
import { paymentConfirmedEmail, welcomeEmail } from "../_shared/email-templates.ts";
import { sendEmail } from "../_shared/resend.ts";
import { timingSafeEqual } from "../_shared/supabase-admin.ts";

const bodySchema = z.discriminatedUnion("template", [
  z.object({
    template: z.literal("welcome"),
    to: z.string().email(),
    data: z.object({ name: z.string().optional() }).default({}),
  }),
  z.object({
    template: z.literal("payment-confirmed"),
    to: z.string().email(),
    data: z.object({
      name: z.string().optional(),
      value: z.number().positive(),
      method: z.enum(["PIX", "BOLETO", "CREDIT_CARD"]),
      paymentId: z.string().optional(),
    }),
  }),
]);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método não permitido" }, 405);

  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!serviceKey || !timingSafeEqual(token, serviceKey)) return json({ error: "Não autorizado" }, 401);

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: parsed.error.issues[0]?.message ?? "Dados inválidos" }, 400);
  const body = parsed.data;
  const appUrl = Deno.env.get("APP_URL") ?? "";

  try {
    const mail =
      body.template === "welcome"
        ? welcomeEmail({ name: body.data.name, appUrl })
        : paymentConfirmedEmail({ name: body.data.name, value: body.data.value, method: body.data.method, appUrl });

    const result = await sendEmail({
      to: body.to,
      ...mail,
      idempotencyKey:
        body.template === "payment-confirmed" && body.data.paymentId
          ? `payment-confirmed/${body.data.paymentId}`
          : undefined,
    });
    return json({ id: result.id });
  } catch (e) {
    console.error("send-email", e);
    return json({ error: "Falha ao enviar e-mail" }, 502);
  }
});
