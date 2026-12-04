"use client";
import { useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Checkbox, ErrorMessage } from "@/components/ui";
import { useRepositoriesStore } from "@/stores/repositories.store";
import { useTranslation } from "@/providers/LanguageProvider";
import { getErrorMessage } from "@/utils";
export function GithubSyncSettings({
  projectId,
  enabled,
}: {
  projectId: string;
  enabled: boolean;
}) {
  const t = useTranslation();
  const save = useRepositoriesStore((s) => s.setGithubSync);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const saving = useRef(false);
  const checkboxId = `github-sync-${projectId}`;
  return (
    <section
      id="github-sync"
      aria-labelledby={`${checkboxId}-title`}
      aria-busy={busy}
      className="space-y-3 border-t pt-5"
    >
      <h2 id={`${checkboxId}-title`} className="flex items-center gap-2 text-sm font-semibold">
        <RefreshCw aria-hidden="true" className="size-4 text-muted-foreground" />
        GitHub Sync
      </h2>
      <label
        htmlFor={checkboxId}
        className={`flex min-h-9 w-fit max-w-full cursor-pointer items-center gap-2.5 text-sm font-medium ${busy ? "cursor-wait opacity-70" : ""}`}
      >
        <Checkbox
          id={checkboxId}
          variant="setting"
          checked={enabled}
          disabled={busy}
          onCheckedChange={async (checked) => {
            if (saving.current) return;
            saving.current = true;
            setBusy(true);
            setError(null);
            setSaved(false);
            try {
              await save(projectId, checked);
              setSaved(true);
            } catch (e) {
              setError(getErrorMessage(e));
            } finally {
              setBusy(false);
              saving.current = false;
            }
          }}
        />
        {t("sync.outboundTitle")}
      </label>
      <p className="text-xs leading-5 text-muted-foreground">{t("sync.outboundDescription")}</p>
      <p
        role="status"
        aria-live="polite"
        className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground"
      >
        <span
          aria-hidden="true"
          className={`size-1.5 rounded-full ${enabled ? "bg-emerald-500" : "bg-amber-500"}`}
        />
        <span
          className={
            enabled
              ? "text-emerald-700 dark:text-emerald-400"
              : "text-amber-700 dark:text-amber-400"
          }
        >
          {enabled ? t("sync.outboundEnabled") : t("sync.outboundDisabled")}
        </span>
        {(busy || saved) && (
          <span className="ml-1 border-l pl-2">
            {busy ? t("sync.savingSettings") : t("common.changesSaved")}
          </span>
        )}
      </p>
      {error && <ErrorMessage message={error} />}
    </section>
  );
}
