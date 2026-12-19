import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { PaymentMethod, PaymentRow } from "@/integrations/supabase/types";

export interface CreatePaymentInput {
  method: PaymentMethod;
  value: number;
  description?: string;
  cpfCnpj: string;
}

export function usePayments() {
  return useQuery({
    queryKey: ["payments"],
    queryFn: async (): Promise<PaymentRow[]> => {
      const { data, error } = await supabase.from("payments").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useCreatePayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreatePaymentInput): Promise<PaymentRow> => {
      const { data, error } = await supabase.functions.invoke("asaas-create-payment", { body: input });
      if (error) {
        // Tenta extrair a mensagem enviada pela Edge Function.
        const ctx = (error as { context?: Response }).context;
        const detail = ctx ? await ctx.json().catch(() => null) : null;
        throw new Error(detail?.error ?? error.message);
      }
      return data.payment as PaymentRow;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["payments"] }),
  });
}
