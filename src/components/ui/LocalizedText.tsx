"use client";
import { useTranslation } from "@/providers/LanguageProvider";
export function LocalizedText({ text }: { text: string }) {
  const t = useTranslation();
  return <>{t(text)}</>;
}
