import i18n, { init as initializeI18n, use as registerPlugin } from "i18next";
import { initReactI18next } from "react-i18next";
import en from "@/shared/locales/en.json";
import th from "@/shared/locales/th.json";

registerPlugin(initReactI18next);

void initializeI18n({
  resources: {
    en: { translation: en },
    th: { translation: th },
  },
  lng: "en",
  fallbackLng: "en",
  interpolation: {
    escapeValue: false,
  },
});

export default i18n;
