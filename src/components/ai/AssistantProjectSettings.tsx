"use client";
import { useEffect, useState } from "react";
import { Checkbox, ErrorMessage } from "@/components/ui";
import { useAssistantStore } from "@/stores/assistant.store";
import { useTranslation } from "@/providers/LanguageProvider";
import { assistantErrorKey } from "@/utils/assistantError";
export function AssistantProjectSettings({
  projectId,
  canManage,
}: {
  projectId: string;
  canManage: boolean;
}) {
  const t = useTranslation();
  const state = useAssistantStore((s) => s.capabilities[projectId]);
  const load = useAssistantStore((s) => s.loadCapabilities),
    save = useAssistantStore((s) => s.setEnabled);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState<string | null>(null);
  const missing = state === undefined;
  useEffect(() => {
    void load(projectId);
  }, [load, projectId, missing]);
  return (
    <section className="space-y-3 border-b pb-5">
      <h2 className="text-sm font-semibold">{t("ai.assistant_title")}</h2>
      {canManage ? (
        <label className="flex w-fit items-center gap-2.5 text-sm">
          <Checkbox
            variant="setting"
            checked={state?.enabled ?? true}
            disabled={busy || state?.loading || !state}
            onCheckedChange={async (enabled) => {
              setBusy(true);
              setError(null);
              try {
                await save(projectId, enabled);
              } catch (e) {
                setError(assistantErrorKey(e));
              } finally {
                setBusy(false);
              }
            }}
          />
          {t("ai.assistant_enable_label")}
        </label>
      ) : (
        <p className="text-sm">
          {t(
            state?.loading || !state
              ? "ai.assistant_loading"
              : state.error
                ? "ai.assistant_error_unavailable"
                : state.enabled === false
                  ? "ai.assistant_disabled"
                  : "ai.assistant_enabled",
          )}
        </p>
      )}
      <p className="text-xs leading-5 text-muted-foreground">
        {t("ai.assistant_enable_description")}
      </p>
      {(error || state?.error) && <ErrorMessage message={error ?? state?.error ?? ""} />}
    </section>
  );
}
