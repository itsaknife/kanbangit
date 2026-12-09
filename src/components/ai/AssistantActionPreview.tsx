"use client";
import { Button } from "@/components/ui";
import { STATUS_TITLES } from "@/constants/board";
import type { IssueStatus } from "@/types";
import { formatDate } from "@/utils";
import { useTranslation } from "@/providers/LanguageProvider";
import { useAssistantStore } from "@/stores/assistant.store";
export function AssistantActionPreview({ projectId }: { projectId: string }) {
  const t = useTranslation();
  const entry = useAssistantStore((s) => s.byProject[projectId]);
  const confirm = useAssistantStore((s) => s.confirm),
    cancel = useAssistantStore((s) => s.cancel);
  if (!entry?.pending) return null;
  const format = (field: string, value: unknown): string => {
    if (value == null || value === "") return t("ai.assistant_none");
    if (field === "priority") return t("issues.priority_" + String(value));
    if (field === "status" && Object.hasOwn(STATUS_TITLES, String(value)))
      return t(STATUS_TITLES[value as IssueStatus]);
    if (field === "startDate" || field === "endDate") return formatDate(String(value));
    return String(value);
  };
  return (
    <section className="space-y-3 rounded-lg border p-3 text-sm">
      <p className="font-medium">{t("ai.assistant_review")}</p>
      <dl className="space-y-2">
        {(
          entry.pending.preview ?? [
            {
              field: "title",
              value: entry.pending.payload.title ?? entry.pending.before?.title,
              before: undefined,
            },
          ]
        ).map((row) => (
          <div key={row.field} className="grid grid-cols-[90px_minmax(0,1fr)] gap-2">
            <dt className="text-xs text-muted-foreground">
              {t("ai.assistant_field_" + row.field)}
            </dt>
            <dd className="whitespace-pre-wrap break-words">
              {row.before !== undefined && (
                <span className="mr-2 text-muted-foreground line-through">
                  {format(row.field, row.before)}
                </span>
              )}
              {format(row.field, row.value)}
            </dd>
          </div>
        ))}
      </dl>
      <div className="flex justify-end gap-2">
        <Button
          size="sm"
          variant="secondary"
          disabled={entry.busy}
          onClick={() => void cancel(projectId)}
        >
          {t(entry.processing === "cancel" ? "ai.assistant_canceling" : "common.cancel")}
        </Button>
        <Button size="sm" disabled={entry.busy} onClick={() => void confirm(projectId)}>
          {t("ai.assistant_confirm")}
        </Button>
      </div>
    </section>
  );
}
