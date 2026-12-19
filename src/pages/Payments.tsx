import { ExternalLink } from "lucide-react";
import { CreatePaymentForm } from "@/components/payments/CreatePaymentForm";
import { PaymentStatusBadge } from "@/components/payments/PaymentStatusBadge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { usePayments } from "@/hooks/usePayments";
import { formatCurrency, formatDate } from "@/lib/format";

const methodLabel = { PIX: "Pix", BOLETO: "Boleto", CREDIT_CARD: "Cartão" } as const;

export default function Payments() {
  const { data: payments = [], isLoading, error } = usePayments();

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Nova cobrança</CardTitle>
          <CardDescription>Escolha a forma de pagamento e gere a cobrança.</CardDescription>
        </CardHeader>
        <CardContent>
          <CreatePaymentForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Histórico</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading && <p className="text-sm text-muted-foreground">Carregando…</p>}
          {error && <p className="text-sm text-destructive">{(error as Error).message}</p>}
          {!isLoading && payments.length === 0 && (
            <p className="text-sm text-muted-foreground">Nenhuma cobrança ainda.</p>
          )}
          <ul className="divide-y">
            {payments.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-medium">{formatCurrency(Number(p.value))}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {methodLabel[p.method]} · {formatDate(p.created_at)}
                    {p.description ? ` · ${p.description}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <PaymentStatusBadge status={p.status} />
                  {p.invoice_url && (
                    <a href={p.invoice_url} target="_blank" rel="noopener noreferrer" aria-label="Abrir fatura">
                      <ExternalLink className="h-4 w-4 text-muted-foreground hover:text-foreground" />
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
