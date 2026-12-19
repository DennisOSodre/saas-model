import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { usePayments } from "@/hooks/usePayments";
import { formatCurrency } from "@/lib/format";

export default function Dashboard() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const { data: payments = [] } = usePayments();
  const paid = payments.filter((p) => p.status === "RECEIVED" || p.status === "CONFIRMED");
  const pending = payments.filter((p) => p.status === "PENDING");
  const sum = (rows: typeof payments) => rows.reduce((acc, p) => acc + Number(p.value), 0);
  const name = (user?.user_metadata?.full_name as string | undefined) ?? user?.email;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t("dashboard.greeting", { name })}</h1>
        <p className="text-muted-foreground">{t("dashboard.subtitle")}</p>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardDescription>{t("dashboard.totalPaid")}</CardDescription>
            <CardTitle>{formatCurrency(sum(paid))}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>{t("dashboard.open")}</CardDescription>
            <CardTitle>{formatCurrency(sum(pending))}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>{t("dashboard.charges")}</CardDescription>
            <CardTitle>{payments.length}</CardTitle>
          </CardHeader>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>{t("dashboard.newCharge")}</CardTitle>
          <CardDescription>{t("dashboard.newChargeDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <Link to="/payments">{t("dashboard.goToPayments")}</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
