"use client";
import { useTranslation } from "@/providers/LanguageProvider";

import { Button } from "@/components/ui";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslation();
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-xl font-semibold">{t("common.somethingWentWrong")}</h1>
      <p className="text-sm text-zinc-500">{t("common.pleaseTryAgainOrComeBackIn")}</p>
      <Button onClick={reset}>{t("common.retry")}</Button>
    </main>
  );
}
