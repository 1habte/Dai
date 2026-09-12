import { createContext, use, useEffect, useState, type PropsWithChildren } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Localization from "expo-localization";
import i18next, { SUPPORTED_LANGUAGES, type Language } from "../lib/i18n";

const LANGUAGE_STORAGE_KEY = "dai:language";

function isSupportedLanguage(value: string | null): value is Language {
  return !!value && (SUPPORTED_LANGUAGES as readonly string[]).includes(value);
}

const LanguageContext = createContext<{
  language: Language;
  setLanguage: (lang: Language) => void;
} | null>(null);

export function useLanguage() {
  const value = use(LanguageContext);
  if (!value) throw new Error("useLanguage must be used within a LanguageProvider");
  return value;
}

export function LanguageProvider({ children }: PropsWithChildren) {
  const [language, setLanguageState] = useState<Language>("en");

  useEffect(() => {
    AsyncStorage.getItem(LANGUAGE_STORAGE_KEY).then((saved) => {
      if (isSupportedLanguage(saved)) {
        i18next.changeLanguage(saved);
        setLanguageState(saved);
        return;
      }
      const deviceLanguage = Localization.getLocales()[0]?.languageCode;
      if (isSupportedLanguage(deviceLanguage)) {
        i18next.changeLanguage(deviceLanguage);
        setLanguageState(deviceLanguage);
      }
    });
  }, []);

  function setLanguage(lang: Language) {
    i18next.changeLanguage(lang);
    setLanguageState(lang);
    AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  }

  return <LanguageContext value={{ language, setLanguage }}>{children}</LanguageContext>;
}
