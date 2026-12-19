import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { usePayments } from "@/hooks/usePayments";
import { formatCurrency } from "@/lib/format";

export default function Dashboard() {
  const { user } = useAuth();
  const { data: payments = [] } = usePayments();
  const paid = payments.filter((p) => p.status === "RECEIVED" || p.status === "CONFIRMED");
  const pending = payments.filter((p) => p.status === "PENDING");
  const sum = (rows: typeof payments) => rows.reduce((acc, p) => acc + Number(p.value), 0);
  const name = (user?.user_metadata?.full_name as string | undefined) ?? user?.email;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Olá, {name}</h1>
        <p className="text-muted-foreground">Resumo da sua conta.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardDescription>Total pago</CardDescription>
            <CardTitle>{formatCurrency(sum(paid))}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Em aberto</CardDescription>
            <CardTitle>{formatCurrency(sum(pending))}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Cobranças</CardDescription>
            <CardTitle>{payments.length}</CardTitle>
          </CardHeader>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Nova cobrança</CardTitle>
          <CardDescription>Gere uma cobrança por Pix, boleto ou cartão.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <Link to="/payments">Ir para pagamentos</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
