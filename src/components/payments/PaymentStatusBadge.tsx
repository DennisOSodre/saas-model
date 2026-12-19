import { Badge, type BadgeProps } from "@/components/ui/badge";
import type { PaymentStatus } from "@/integrations/supabase/types";

const map: Record<PaymentStatus, { label: string; variant: BadgeProps["variant"] }> = {
  PENDING: { label: "Pendente", variant: "secondary" },
  RECEIVED: { label: "Pago", variant: "success" },
  CONFIRMED: { label: "Confirmado", variant: "success" },
  OVERDUE: { label: "Vencido", variant: "destructive" },
  REFUNDED: { label: "Estornado", variant: "outline" },
  CANCELED: { label: "Cancelado", variant: "outline" },
  FAILED: { label: "Falhou", variant: "destructive" },
};

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const { label, variant } = map[status] ?? { label: status, variant: "outline" as const };
  return <Badge variant={variant}>{label}</Badge>;
}
