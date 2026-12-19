import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";

/** Exibe o QR Code (base64 vindo do Asaas) e o código "copia e cola". */
export function PixQrCode({ qrCode, payload }: { qrCode: string | null; payload: string | null }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  if (!qrCode && !payload) return null;

  const copy = async () => {
    if (!payload) return;
    await navigator.clipboard.writeText(payload);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex flex-col items-center gap-3">
      {qrCode && <img src={`data:image/png;base64,${qrCode}`} alt={t("payments.pix.alt")} className="h-48 w-48 rounded-md border" />}
      {payload && (
        <>
          <code className="max-w-full break-all rounded bg-muted p-2 text-xs">{payload}</code>
          <Button variant="outline" size="sm" onClick={copy}>
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? t("payments.pix.copied") : t("payments.pix.copy")}
          </Button>
        </>
      )}
    </div>
  );
}
