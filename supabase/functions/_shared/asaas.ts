// Cliente mínimo da API v3 do Asaas.
// Sandbox: https://api-sandbox.asaas.com/v3 · Produção: https://api.asaas.com/v3

export type BillingType = "PIX" | "BOLETO" | "CREDIT_CARD";

export class AsaasError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

const baseUrl = () =>
  Deno.env.get("ASAAS_ENV") === "production" ? "https://api.asaas.com/v3" : "https://api-sandbox.asaas.com/v3";

async function request<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const apiKey = Deno.env.get("ASAAS_API_KEY");
  if (!apiKey) throw new Error("ASAAS_API_KEY não configurada");

  const res = await fetch(`${baseUrl()}${path}`, {
    method: init.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      access_token: apiKey,
      "User-Agent": "saas-model",
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = (data?.errors as { description?: string }[] | undefined)?.map((e) => e.description).join("; ");
    throw new AsaasError(detail || `Asaas respondeu ${res.status}`, res.status);
  }
  return data as T;
}

export interface AsaasPayment {
  id: string;
  status: string;
  value: number;
  billingType: BillingType;
  dueDate: string;
  description?: string;
  invoiceUrl?: string;
  bankSlipUrl?: string;
  paymentDate?: string | null;
  clientPaymentDate?: string | null;
}

export const createCustomer = (input: { name: string; email: string; cpfCnpj: string }) =>
  request<{ id: string }>("/customers", { method: "POST", body: input });

export const createPayment = (input: {
  customer: string;
  billingType: BillingType;
  value: number;
  dueDate: string; // YYYY-MM-DD
  description?: string;
  externalReference?: string;
}) => request<AsaasPayment>("/payments", { method: "POST", body: input });

export const getPixQrCode = (paymentId: string) =>
  request<{ encodedImage: string; payload: string; expirationDate: string }>(`/payments/${paymentId}/pixQrCode`);
