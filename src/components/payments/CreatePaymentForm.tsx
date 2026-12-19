import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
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
  value: z.number({ error: "validation.valueRequired" }).min(5, "validation.valueMin"),
  description: z.string().max(200).optional(),
  cpfCnpj: z.string().refine((v) => [11, 14].includes(onlyDigits(v).length), "validation.documentInvalid"),
});
type Values = z.infer<typeof schema>;

export function CreatePaymentForm() {
  const { t } = useTranslation();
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
      toast({ title: t("payments.form.createdToast") });
    } catch (e) {
      toast({ variant: "destructive", title: t("payments.form.errorTitle"), description: (e as Error).message });
    }
  };

  return (
    <div className="space-y-6">
      <Form {...form}>
        <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <FormField
            control={form.control}
            name="method"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("payments.form.method")}</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="PIX">{t("payments.methods.PIX")}</SelectItem>
                    <SelectItem value="BOLETO">{t("payments.methods.BOLETO")}</SelectItem>
                    <SelectItem value="CREDIT_CARD">{t("payments.methods.CREDIT_CARD")}</SelectItem>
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
                <FormLabel>{t("payments.form.value")}</FormLabel>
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
                <FormLabel>{t("payments.form.document")}</FormLabel>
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
                <FormLabel>{t("payments.form.description")}</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button type="submit" disabled={create.isPending}>
            {create.isPending ? t("payments.form.submitting") : t("payments.form.submit")}
          </Button>
        </form>
      </Form>

      {created && (
        <div className="space-y-3 rounded-lg border p-4">
          <p className="text-sm font-medium">{t("payments.form.createdTitle")}</p>
          {created.method === "PIX" && <PixQrCode qrCode={created.pix_qr_code} payload={created.pix_payload} />}
          {created.method === "BOLETO" && created.bank_slip_url && (
            <Button asChild variant="outline">
              <a href={created.bank_slip_url} target="_blank" rel="noopener noreferrer">
                {t("payments.form.openBoleto")}
              </a>
            </Button>
          )}
          {created.method === "CREDIT_CARD" && created.invoice_url && (
            <Button asChild>
              <a href={created.invoice_url} target="_blank" rel="noopener noreferrer">
                {t("payments.form.payWithCard")}
              </a>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
