import i18n from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import { initReactI18next } from "react-i18next";
import de from "./locales/de";
import en from "./locales/en";
import es from "./locales/es";
import fr from "./locales/fr";
import it from "./locales/it";
import pt from "./locales/pt";
import zh from "./locales/zh";

/** Idiomas suportados (nome no próprio idioma, para o seletor). */
export const LANGUAGES = [
  { code: "pt", label: "Português", locale: "pt-BR" },
  { code: "en", label: "English", locale: "en-US" },
  { code: "es", label: "Español", locale: "es-ES" },
  { code: "fr", label: "Français", locale: "fr-FR" },
  { code: "de", label: "Deutsch", locale: "de-DE" },
  { code: "it", label: "Italiano", locale: "it-IT" },
  { code: "zh", label: "中文", locale: "zh-CN" },
] as const;

export type LanguageCode = (typeof LANGUAGES)[number]["code"];

/** Locale BCP 47 para Intl (datas, moeda) a partir do idioma atual. */
export const intlLocale = (code?: string) => LANGUAGES.find((l) => l.code === code)?.locale ?? "pt-BR";

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      pt: { translation: pt },
      en: { translation: en },
      es: { translation: es },
      fr: { translation: fr },
      de: { translation: de },
      it: { translation: it },
      zh: { translation: zh },
    },
    supportedLngs: LANGUAGES.map((l) => l.code),
    fallbackLng: "pt",
    load: "languageOnly", // pt-BR, pt-PT → pt · zh-CN, zh-TW → zh
    nonExplicitSupportedLngs: true,
    interpolation: { escapeValue: false }, // o React já escapa
    detection: {
      order: ["localStorage", "navigator"],
      lookupLocalStorage: "lang",
      caches: ["localStorage"],
    },
  });

const syncHtmlLang = (lng?: string) => {
  document.documentElement.lang = intlLocale(lng);
};
syncHtmlLang(i18n.resolvedLanguage);
i18n.on("languageChanged", () => syncHtmlLang(i18n.resolvedLanguage));

export default i18n;
