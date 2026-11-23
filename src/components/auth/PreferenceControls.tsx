"use client";

import { useId } from "react";
import { useLanguage, useTranslation } from "@/providers/LanguageProvider";
import { useTheme } from "@/providers/ThemeProvider";
import { cn } from "@/utils";

export function ThemeOptions({ preview = false }: { preview?: boolean }) {
  const { theme, setTheme } = useTheme();
  const t = useTranslation();
  const name = useId();
  return (
    <fieldset className={preview ? "min-w-0" : "border-t px-1 py-2"}>
      <legend
        className={
          preview ? "sr-only" : "float-left mb-1 w-full px-1 text-[11px] text-muted-foreground"
        }
      >
        {t("auth.appearance")}
      </legend>
      <div className={preview ? "grid grid-cols-2 gap-3" : "clear-both space-y-0.5"}>
        {(["light", "dark"] as const).map((value) => (
          <label
            key={value}
            className={cn(
              "relative cursor-pointer rounded-md focus-within:ring-2 focus-within:ring-ring",
              preview
                ? "border p-2 transition-colors hover:border-muted-foreground"
                : "flex items-center gap-2 px-2 py-1.5 text-xs hover:bg-accent",
              preview && theme === value
                ? "border-emerald-500 ring-1 ring-emerald-500"
                : "border-border",
            )}
          >
            <input
              type="radio"
              name={name}
              value={value}
              checked={theme === value}
              onChange={() => setTheme(value)}
              className="peer sr-only"
            />
            {preview && (
              <span
                aria-hidden="true"
                className={cn(
                  "mb-2 block h-24 rounded border sm:h-32",
                  value === "light"
                    ? "border-neutral-200 bg-white"
                    : "border-neutral-800 bg-neutral-950",
                )}
              />
            )}
            <span className="flex items-center gap-2 text-xs">
              <span
                aria-hidden="true"
                className={cn(
                  "flex h-3 w-3 shrink-0 items-center justify-center rounded-full border",
                  theme === value ? "border-foreground" : "border-muted-foreground/50",
                )}
              >
                {theme === value && <span className="h-1.5 w-1.5 rounded-full bg-foreground" />}
              </span>
              {t(value === "light" ? t("auth.light") : t("auth.dark"))}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function LanguageOptions() {
  const { language, setLanguage } = useLanguage();
  const t = useTranslation();
  const name = useId();
  return (
    <fieldset className="border-t px-1 py-2">
      <legend className="float-left mb-1 w-full px-1 text-[11px] text-muted-foreground">
        {t("auth.language")}
      </legend>
      <div className="clear-both space-y-0.5">
        {(
          [
            { value: "vi", label: "VI — Tiếng Việt" },
            { value: "en", label: "ENG — English" },
          ] as const
        ).map(({ value, label }) => (
          <label
            key={value}
            className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-accent focus-within:ring-2 focus-within:ring-ring"
          >
            <input
              type="radio"
              name={name}
              value={value}
              checked={language === value}
              onChange={() => setLanguage(value)}
              className="sr-only"
            />
            <span aria-hidden="true" className="flex h-3 w-3 shrink-0 items-center justify-center">
              {language === value && <span className="h-1.5 w-1.5 rounded-full bg-foreground" />}
            </span>
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
