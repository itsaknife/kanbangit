"use client";
import { useState } from "react";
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
  return (
    <section className="space-y-2 border-t pt-5">
      <label className="flex items-center justify-between gap-4 text-sm font-medium">
        {t("sync.outboundTitle")}
        <Checkbox
          checked={enabled}
          disabled={busy}
          onCheckedChange={async (checked) => {
            if (busy) return;
            setBusy(true);
            setError(null);
            try {
              await save(projectId, checked);
            } catch (e) {
              setError(getErrorMessage(e));
            } finally {
              setBusy(false);
            }
          }}
        />
      </label>
      <p className="text-xs leading-5 text-muted-foreground">{t("sync.outboundDescription")}</p>
      {!enabled && (
        <p role="status" className="text-xs text-amber-600 dark:text-amber-400">
          {t("sync.outboundPaused")}
        </p>
      )}
      {error && <ErrorMessage message={error} />}
    </section>
  );
}
