import i18next from "i18next";
import { initReactI18next } from "react-i18next";
import { en } from "./en";
import { am } from "./am";

export const SUPPORTED_LANGUAGES = ["en", "am"] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];

i18next.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    am: { translation: am },
  },
  lng: "en",
  fallbackLng: "en",
  interpolation: { escapeValue: false },
  // react-i18next's own Suspense integration expects a bundler-level async
  // setup (backend plugins, code-split namespaces) we don't have — both
  // languages are just loaded eagerly above, so this simply isn't needed.
  react: { useSuspense: false },
});

export default i18next;
