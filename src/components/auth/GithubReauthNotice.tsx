"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertTriangle, X } from "lucide-react";
import { ROUTES } from "@/constants";
import { useTranslation } from "@/providers/LanguageProvider";

export function GithubReauthNotice() {
  const t = useTranslation();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const show = () => setVisible(true);
    window.addEventListener("kanbangit:github-reauth-required", show);
    return () => window.removeEventListener("kanbangit:github-reauth-required", show);
  }, []);

  if (!visible) return null;
  return (
    <div
      role="alert"
      className="flex items-center justify-between gap-3 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm"
    >
      <div className="flex min-w-0 items-center gap-2 text-amber-800 dark:text-amber-300">
        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
        <span>{t("auth.githubReconnectRequiredDescription")}</span>
        <Link
          href={`${ROUTES.settings}#connections`}
          className="shrink-0 font-medium underline underline-offset-4"
          onClick={() => setVisible(false)}
        >
          {t("auth.reconnectGitHub")}
        </Link>
      </div>
      <button
        type="button"
        aria-label={t("common.dismiss")}
        className="rounded p-1 text-muted-foreground hover:bg-amber-500/10 hover:text-foreground"
        onClick={() => setVisible(false)}
      >
        <X className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}
