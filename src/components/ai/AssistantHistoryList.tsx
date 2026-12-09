"use client";
import { useEffect, useState } from "react";
import { MessageSquare, Trash2 } from "lucide-react";
import { Button, Modal, Spinner, Tooltip } from "@/components/ui";
import { useTranslation } from "@/providers/LanguageProvider";
import { useAssistantStore } from "@/stores/assistant.store";
import { formatDate } from "@/utils";
export function AssistantHistoryList({
  projectId,
  onSelect,
}: {
  projectId: string;
  onSelect: (id: string) => Promise<void>;
}) {
  const t = useTranslation();
  const history = useAssistantStore((s) => s.history[projectId]);
  const entry = useAssistantStore((s) => s.byProject[projectId]);
  const list = useAssistantStore((s) => s.list),
    remove = useAssistantStore((s) => s.remove);
  const [deleting, setDeleting] = useState<string | null>(null),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    void list(projectId);
  }, [list, projectId]);
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-3">
      {history?.loading && <Spinner />}
      {!history?.loading && !history?.items.length && (
        <p className="py-12 text-center text-sm text-muted-foreground">{t("ai.history_empty")}</p>
      )}
      <ul className="divide-y">
        {history?.items.map((c) => (
          <li key={c.id} className="flex items-center gap-2 py-2">
            <Button
              variant="ghost"
              disabled={entry?.busy || busy}
              className="h-auto min-w-0 flex-1 justify-start gap-3 px-2 py-3 text-left"
              onClick={() => void onSelect(c.id)}
            >
              <MessageSquare className="size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0">
                <span className="block truncate text-sm">{c.title}</span>
                <span className="mt-1 block text-xs font-normal text-muted-foreground">
                  {formatDate(c.updatedAt)}
                </span>
              </span>
            </Button>
            <Tooltip content={t("ai.history_delete")}>
              <Button
                variant="danger-outline"
                size="icon"
                aria-label={t("ai.history_delete")}
                disabled={busy || entry?.busy}
                onClick={() => setDeleting(c.id)}
              >
                <Trash2 className="size-3.5" />
              </Button>
            </Tooltip>
          </li>
        ))}
      </ul>
      {history?.cursor && (
        <Button
          variant="ghost"
          size="sm"
          disabled={history.loading}
          onClick={() => void list(projectId, true)}
        >
          {t("ai.history_more")}
        </Button>
      )}
      {entry?.error && (
        <p role="alert" className="mt-3 text-xs text-destructive">
          {t(entry.error)}
        </p>
      )}
      <Modal
        open={!!deleting}
        title={t("ai.history_delete")}
        context={t("ai.assistant_title")}
        size="sm"
        onClose={() => {
          if (!busy) setDeleting(null);
        }}
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">{t("ai.history_delete_one_confirm")}</p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={busy} onClick={() => setDeleting(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="danger"
              loading={busy}
              onClick={async () => {
                if (!deleting) return;
                setBusy(true);
                try {
                  await remove(projectId, deleting);
                  setDeleting(null);
                } catch {
                  /* Store exposes the error. */
                } finally {
                  setBusy(false);
                }
              }}
            >
              {t("ai.history_confirm_delete")}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
