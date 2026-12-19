// Cria cliente (se necessário) e cobrança no Asaas para o usuário autenticado.
import { z } from "npm:zod@3";
import { AsaasError, createCustomer, createPayment, getPixQrCode } from "../_shared/asaas.ts";
import { corsHeaders, json } from "../_shared/cors.ts";
import { createAdminClient, createUserClient } from "../_shared/supabase-admin.ts";

const bodySchema = z.object({
  method: z.enum(["PIX", "BOLETO", "CREDIT_CARD"]),
  value: z.number().min(5).max(100000),
  description: z.string().trim().max(200).optional(),
  cpfCnpj: z.string().regex(/^(\d{11}|\d{14})$/, "CPF/CNPJ deve ter 11 ou 14 dígitos"),
});

const dueDate = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método não permitido" }, 405);

  // 1) Quem está chamando? (o JWT vem do supabase.functions.invoke)
  const authorization = req.headers.get("Authorization");
  if (!authorization) return json({ error: "Não autenticado" }, 401);
  const { data: auth, error: authError } = await createUserClient(authorization).auth.getUser();
  if (authError || !auth.user) return json({ error: "Sessão inválida" }, 401);
  const user = auth.user;

  // 2) Valida a entrada
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: parsed.error.issues[0]?.message ?? "Dados inválidos" }, 400);
  const input = parsed.data;

  const admin = createAdminClient();

  try {
    // 3) Garante o cliente no Asaas
    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("full_name, asaas_customer_id")
      .eq("id", user.id)
      .single();
    if (profileError) throw profileError;

    let customerId = profile.asaas_customer_id;
    if (!customerId) {
      const customer = await createCustomer({
        name: profile.full_name || user.email!,
        email: user.email!,
        cpfCnpj: input.cpfCnpj,
      });
      customerId = customer.id;
      const { error } = await admin
        .from("profiles")
        .update({ asaas_customer_id: customerId, cpf_cnpj: input.cpfCnpj })
        .eq("id", user.id);
      if (error) throw error;
    }

    // 4) Cria a cobrança. Cartão: o pagamento acontece na página da fatura (invoiceUrl),
    //    então os dados do cartão nunca passam por este servidor.
    const charge = await createPayment({
      customer: customerId,
      billingType: input.method,
      value: input.value,
      dueDate: dueDate(3),
      description: input.description || undefined,
      externalReference: user.id,
    });

    // 5) Pix: busca o QR Code (falha aqui não impede o uso da fatura)
    let pix: { encodedImage: string; payload: string } | null = null;
    if (input.method === "PIX") {
      pix = await getPixQrCode(charge.id).catch((e) => {
        console.error("pixQrCode falhou", e);
        return null;
      });
    }

    // 6) Grava localmente (somente service role escreve em payments)
    const { data: payment, error: insertError } = await admin
      .from("payments")
      .insert({
        user_id: user.id,
        asaas_payment_id: charge.id,
        method: input.method,
        status: "PENDING",
        value: input.value,
        description: input.description || null,
        due_date: charge.dueDate,
        invoice_url: charge.invoiceUrl ?? null,
        bank_slip_url: charge.bankSlipUrl ?? null,
        pix_payload: pix?.payload ?? null,
        pix_qr_code: pix?.encodedImage ?? null,
      })
      .select()
      .single();
    if (insertError) throw insertError;

    return json({ payment });
  } catch (e) {
    console.error("asaas-create-payment", e);
    if (e instanceof AsaasError) return json({ error: e.message }, 502);
    return json({ error: "Erro interno ao criar a cobrança" }, 500);
  }
});
