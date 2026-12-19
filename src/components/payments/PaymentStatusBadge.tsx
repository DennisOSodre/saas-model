import { useTranslation } from "react-i18next";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import type { PaymentStatus } from "@/integrations/supabase/types";

const variants: Record<PaymentStatus, BadgeProps["variant"]> = {
  PENDING: "secondary",
  RECEIVED: "success",
  CONFIRMED: "success",
  OVERDUE: "destructive",
  REFUNDED: "outline",
  CANCELED: "outline",
  FAILED: "destructive",
};

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const { t } = useTranslation();
  return <Badge variant={variants[status] ?? "outline"}>{t(`payments.status.${status}`, { defaultValue: status })}</Badge>;
}
