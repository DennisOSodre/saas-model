import i18n, { intlLocale } from "@/i18n";

const locale = () => intlLocale(i18n.resolvedLanguage);

/** Valores são sempre em reais (BRL, moeda do Asaas); só a formatação muda com o idioma. */
export const formatCurrency = (value: number) =>
  new Intl.NumberFormat(locale(), { style: "currency", currency: "BRL" }).format(value);

export const formatDate = (iso: string | null | undefined) =>
  iso ? new Intl.DateTimeFormat(locale(), { dateStyle: "short" }).format(new Date(iso)) : "—";

export const onlyDigits = (v: string) => v.replace(/\D/g, "");

export function formatCpfCnpj(v: string) {
  const d = onlyDigits(v).slice(0, 14);
  if (d.length <= 11) {
    return d
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
  }
  return d
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d{1,2})$/, "$1-$2");
}
