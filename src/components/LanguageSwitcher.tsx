import { Globe } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LANGUAGES } from "@/i18n";

/** Seletor de idioma. A escolha fica salva em localStorage ("lang"). */
export function LanguageSwitcher({ className }: { className?: string }) {
  const { i18n, t } = useTranslation();
  const current = i18n.resolvedLanguage ?? "pt";

  return (
    <Select value={current} onValueChange={(code) => void i18n.changeLanguage(code)}>
      <SelectTrigger className={className ?? "h-9 w-[150px]"} aria-label={t("common.language")}>
        <Globe className="mr-2 h-4 w-4 shrink-0 opacity-70" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {LANGUAGES.map((l) => (
          <SelectItem key={l.code} value={l.code} lang={l.locale}>
            {l.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
