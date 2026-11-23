"use client";
import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { translate, type TranslationValues } from "@/utils/translate";
export type Language = "vi" | "en";
const LanguageContext = createContext<{
  language: Language;
  setLanguage: (value: Language) => void;
} | null>(null);
const key = "kanbangit-language";
const eventName = "kanbangit-language-change";
function snapshot(): Language {
  try {
    return localStorage.getItem(key) === "en" ? "en" : "vi";
  } catch {
    return "vi";
  }
}
function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(eventName, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(eventName, callback);
  };
}
export function LanguageProvider({ children }: { children: ReactNode }) {
  const language = useSyncExternalStore(subscribe, snapshot, () => "vi" as Language);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  const setLanguage = (value: Language) => {
    localStorage.setItem(key, value);
    window.dispatchEvent(new Event(eventName));
  };
  return <LanguageContext value={{ language, setLanguage }}>{children}</LanguageContext>;
}
export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("LanguageProvider is required");
  return context;
}
export function useTranslation() {
  const { language } = useLanguage();
  return (text: string, values?: TranslationValues) => translate(text, language, values);
}
