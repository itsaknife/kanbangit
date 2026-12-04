"use client";
import { useRef, useState } from "react";
import { Copy } from "lucide-react";
import { Checkbox, ErrorMessage } from "@/components/ui";
import { useRepositoriesStore } from "@/stores/repositories.store";
import { useTranslation } from "@/providers/LanguageProvider";
import { getErrorMessage } from "@/utils";

export function DuplicateDetectionSettings({
  projectId,
  enabled,
}: {
  projectId: string;
  enabled: boolean;
}) {
  const t = useTranslation();
  const save = useRepositoriesStore((s) => s.setDuplicateDetection);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const saving = useRef(false);
  const id = `duplicate-detection-${projectId}`;
  return (
    <section aria-labelledby={`${id}-title`} aria-busy={busy} className="space-y-3 border-t pt-5">
      <h2 id={`${id}-title`} className="flex items-center gap-2 text-sm font-semibold">
        <Copy aria-hidden className="size-4 text-muted-foreground" />
        {t("ai.settingsTitle")}
      </h2>
      <label
        htmlFor={id}
        className="flex min-h-9 w-fit cursor-pointer items-center gap-2.5 text-sm font-medium"
      >
        <Checkbox
          id={id}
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
              saving.current = false;
              setBusy(false);
            }
          }}
        />
        {t("ai.duplicateSettingLabel")}
      </label>
      <p className="text-xs leading-5 text-muted-foreground">
        {t("ai.duplicateSettingDescription")}
      </p>
      <p role="status" aria-live="polite" className="text-xs text-muted-foreground">
        {t(enabled ? "ai.duplicateSettingEnabled" : "ai.duplicateSettingDisabled")}
        {busy || saved ? ` · ${t(busy ? "ai.savingSettings" : "common.changesSaved")}` : ""}
      </p>
      {error && <ErrorMessage message={error} />}
    </section>
  );
}
