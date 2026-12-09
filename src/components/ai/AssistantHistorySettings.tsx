"use client";
import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { Button, Select, Modal, ErrorMessage, Spinner } from "@/components/ui";
import { useAssistantStore } from "@/stores/assistant.store";
import { useTranslation } from "@/providers/LanguageProvider";
import type { AssistantRetentionDays } from "@/types/assistant-history.types";
import { AssistantProjectSettings } from "./AssistantProjectSettings";

export function AssistantHistorySettings({
  projectId,
  projectName,
  canManage = false,
}: {
  projectId: string;
  projectName: string;
  canManage?: boolean;
}) {
  const t = useTranslation();
  const state = useAssistantStore((s) => s.settings[projectId]);
  const load = useAssistantStore((s) => s.loadSettings);
  const save = useAssistantStore((s) => s.saveSettings);
  const clearHistory = useAssistantStore((s) => s.clearHistory);
  const [draft, setDraft] = useState<AssistantRetentionDays | null>(null);
  const [confirm, setConfirm] = useState<"reduce" | "delete" | null>(null);
  const [saved, setSaved] = useState(false);
  const missing = state === undefined;
  useEffect(() => {
    void load(projectId);
  }, [load, projectId, missing]);
  const days = draft ?? state?.data?.retentionDays ?? 30;
  const busy = state?.saving || state?.loading;
  async function persist() {
    if (await save(projectId, days)) {
      setDraft(null);
      setSaved(true);
      setConfirm(null);
    }
  }
  return (
    <section className="space-y-6">
      <AssistantProjectSettings projectId={projectId} canManage={canManage} />
      <div>
        <h2 className="text-sm font-semibold">{t("ai.history_settings_title")}</h2>
        <p className="mt-1 text-xs text-muted-foreground">{t("ai.history_settings_scope")}</p>
      </div>
      {state?.loading && <Spinner />}
      {state?.error && <ErrorMessage message={state.error} onRetry={() => load(projectId)} />}
      {state?.data && (
        <>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              setSaved(false);
              if (state.data && days < state.data.retentionDays) setConfirm("reduce");
              else void persist();
            }}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium">{t("ai.history_retention_label")}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("ai.history_retention_description")}
                </p>
              </div>
              <div className="w-full sm:w-40 sm:shrink-0">
                <Select
                  aria-label={t("ai.history_retention_label")}
                  value={String(days)}
                  disabled={busy}
                  options={[7, 14, 30].map((d) => ({
                    value: String(d),
                    label: t("ai.history_retention_days", { days: d }),
                  }))}
                  onChange={(value) => {
                    setDraft(Number(value) as AssistantRetentionDays);
                    setSaved(false);
                  }}
                />
              </div>
            </div>
            <div className="flex justify-end">
              <Button
                type="submit"
                size="sm"
                loading={state.saving}
                disabled={busy || days === state.data.retentionDays}
              >
                {t("common.saveChanges")}
              </Button>
            </div>
          </form>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-5">
            <div>
              <h3 className="text-sm font-medium">{t("ai.history_delete_all")}</h3>
              <p className="mt-1 text-xs text-muted-foreground">{t("ai.history_delete_scope")}</p>
            </div>
            <Button
              variant="danger-outline"
              size="sm"
              disabled={busy}
              onClick={() => {
                setSaved(false);
                setConfirm("delete");
              }}
            >
              <Trash2 className="size-3.5" />
              {t("ai.history_delete_all")}
            </Button>
          </div>
        </>
      )}
      {saved && (
        <p role="status" className="text-xs text-emerald-600 dark:text-emerald-400">
          {t("common.changesSaved")}
        </p>
      )}
      <Modal
        open={confirm !== null}
        context={projectName}
        title={t(
          confirm === "delete" ? "ai.history_delete_all" : "ai.history_retention_confirm_title",
        )}
        size="sm"
        onClose={() => {
          if (!state?.saving) setConfirm(null);
        }}
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {t(
              confirm === "delete" ? "ai.history_delete_confirm" : "ai.history_retention_confirm",
              { days },
            )}
          </p>
          {state?.error && <ErrorMessage message={state.error} />}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={state?.saving} onClick={() => setConfirm(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="danger"
              loading={state?.saving}
              onClick={async () => {
                if (confirm === "reduce") await persist();
                else if (await clearHistory(projectId)) {
                  setConfirm(null);
                  setSaved(true);
                }
              }}
            >
              {t(confirm === "delete" ? "ai.history_delete_all" : "common.saveChanges")}
            </Button>
          </div>
        </div>
      </Modal>
    </section>
  );
}
