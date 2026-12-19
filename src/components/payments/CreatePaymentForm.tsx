import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PixQrCode } from "@/components/payments/PixQrCode";
import { toast } from "@/hooks/use-toast";
import { useCreatePayment } from "@/hooks/usePayments";
import { formatCpfCnpj, onlyDigits } from "@/lib/format";
import type { PaymentRow } from "@/integrations/supabase/types";

const schema = z.object({
  method: z.enum(["PIX", "BOLETO", "CREDIT_CARD"]),
  value: z.number({ error: "Informe um valor" }).min(5, "Valor mínimo: R$ 5,00"),
  description: z.string().max(200).optional(),
  cpfCnpj: z.string().refine((v) => [11, 14].includes(onlyDigits(v).length), "CPF ou CNPJ inválido"),
});
type Values = z.infer<typeof schema>;

export function CreatePaymentForm() {
  const create = useCreatePayment();
  const [created, setCreated] = useState<PaymentRow | null>(null);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { method: "PIX", value: 50, description: "", cpfCnpj: "" },
  });

  const onSubmit = async (v: Values) => {
    try {
      const payment = await create.mutateAsync({ ...v, cpfCnpj: onlyDigits(v.cpfCnpj) });
      setCreated(payment);
      toast({ title: "Cobrança criada" });
    } catch (e) {
      toast({ variant: "destructive", title: "Erro ao criar cobrança", description: (e as Error).message });
    }
  };

  return (
    <div className="space-y-6">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <FormField
            control={form.control}
            name="method"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Forma de pagamento</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="PIX">Pix</SelectItem>
                    <SelectItem value="BOLETO">Boleto</SelectItem>
                    <SelectItem value="CREDIT_CARD">Cartão de crédito</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="value"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Valor (R$)</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    step="0.01"
                    min="5"
                    {...field}
                    value={Number.isNaN(field.value) ? "" : field.value}
                    onChange={(e) => field.onChange(e.target.valueAsNumber)}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="cpfCnpj"
            render={({ field }) => (
              <FormItem>
                <FormLabel>CPF/CNPJ</FormLabel>
                <FormControl>
                  <Input
                    inputMode="numeric"
                    placeholder="000.000.000-00"
                    {...field}
                    onChange={(e) => field.onChange(formatCpfCnpj(e.target.value))}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Descrição (opcional)</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button type="submit" disabled={create.isPending}>
            {create.isPending ? "Gerando…" : "Gerar cobrança"}
          </Button>
        </form>
      </Form>

      {created && (
        <div className="space-y-3 rounded-lg border p-4">
          <p className="text-sm font-medium">Cobrança gerada</p>
          {created.method === "PIX" && <PixQrCode qrCode={created.pix_qr_code} payload={created.pix_payload} />}
          {created.method === "BOLETO" && created.bank_slip_url && (
            <Button asChild variant="outline">
              <a href={created.bank_slip_url} target="_blank" rel="noopener noreferrer">
                Abrir boleto
              </a>
            </Button>
          )}
          {created.method === "CREDIT_CARD" && created.invoice_url && (
            <Button asChild>
              <a href={created.invoice_url} target="_blank" rel="noopener noreferrer">
                Pagar com cartão
              </a>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
