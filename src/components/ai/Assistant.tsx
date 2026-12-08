"use client";
import { useEffect, useState } from "react";
import { STATUS_TITLES } from "@/constants/board";
import type { IssueStatus } from "@/types";
import { formatDate } from "@/utils";
import { Bot, Send, Lightbulb, History, Trash2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useRepoId } from "@/hooks";
import { useLanguage, useTranslation } from "@/providers/LanguageProvider";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { assistantService } from "@/services/assistant.service";
import { useAssistantStore } from "@/stores/assistant.store";
import { AssistantMessage } from "./AssistantMessage";
export function Assistant() {
  const { user } = useAuth();
  const p = useRepoId(),
    { language } = useLanguage(),
    t = useTranslation();
  const [open, setOpen] = useState(false),
    [historyOpen, setHistoryOpen] = useState(false),
    [deleting, setDeleting] = useState<string | null>(null),
    [deleteBusy, setDeleteBusy] = useState(false),
    [suggestionsOpen, setSuggestionsOpen] = useState(false),
    [draft, setDraft] = useState(""),
    [tools, setTools] = useState<string[]>([]);
  const history = useAssistantStore((s) => s.history[p]);
  const listHistory = useAssistantStore((s) => s.list),
    openConversation = useAssistantStore((s) => s.open),
    removeConversation = useAssistantStore((s) => s.remove);
  const entry = useAssistantStore((s) => s.byProject[p]),
    send = useAssistantStore((s) => s.send),
    confirm = useAssistantStore((s) => s.confirm),
    cancel = useAssistantStore((s) => s.cancel),
    reset = useAssistantStore((s) => s.reset);
  useEffect(() => {
    useAssistantStore.getState().clear();
  }, [user?.id]);
  useEffect(() => {
    reset(p);
  }, [p, user?.id, reset]);
  useEffect(() => {
    let active = true;
    assistantService
      .capabilities(p)
      .then((r) => {
        if (active) setTools(r.tools);
      })
      .catch(() => {
        if (active) setTools([]);
      });
    return () => {
      active = false;
    };
  }, [p, open]);
  const submit = () => {
    if (draft.trim() && !entry?.busy && !entry?.pending) {
      void send(p, draft.trim(), language);
      setDraft("");
    }
  };
  const formatPreview = (field: string, value: unknown): string => {
    if (value === null || value === undefined || value === "") return t("ai.assistant_none");
    if (field === "priority") return t("issues.priority_" + String(value));
    if (field === "status" && Object.hasOwn(STATUS_TITLES, String(value)))
      return t(STATUS_TITLES[value as IssueStatus]);
    if (field === "startDate" || field === "endDate") return formatDate(String(value));
    return String(value);
  };
  return (
    <>
      <Button
        size="icon"
        className="fixed bottom-8 right-5 z-40 h-12 w-12 rounded-full shadow-lg"
        title={t("ai.assistant_title")}
        onClick={() => setOpen(true)}
        aria-label={t("ai.assistant_title")}
      >
        <Bot className="size-5" />
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        context="KanbanGit"
        title={t("ai.assistant_title")}
        size="sm"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <Button
              variant="ghost"
              aria-expanded={suggestionsOpen}
              disabled={entry?.busy || !!entry?.pending}
              onClick={() => setSuggestionsOpen((value) => !value)}
            >
              <Lightbulb className="size-4" />
              {t("ai.assistant_suggestions")}
            </Button>
            <Button
              variant="ghost"
              disabled={entry?.busy}
              onClick={() => {
                reset(p);
                setHistoryOpen(false);
                setDeleting(null);
              }}
            >
              {t("ai.assistant_new")}
            </Button>
          </div>
          <div className="flex justify-end">
            <Button
              variant="ghost"
              disabled={entry?.busy}
              aria-expanded={historyOpen}
              onClick={() => {
                setHistoryOpen(!historyOpen);
                if (!historyOpen) void listHistory(p);
              }}
            >
              <History className="size-4" />
              {t("ai.history_title")}
            </Button>
          </div>
          {historyOpen && (
            <div className="max-h-48 overflow-y-auto border-y py-2 space-y-1">
              {history?.loading && (
                <p className="text-sm text-muted-foreground">{t("ai.assistant_processing")}</p>
              )}
              {!history?.loading && !history?.items.length && (
                <p className="text-sm text-muted-foreground">{t("ai.history_empty")}</p>
              )}
              {history?.items.map((c) => (
                <div key={c.id} className="flex items-center gap-2 rounded-md hover:bg-muted">
                  <Button
                    variant="ghost"
                    className="min-w-0 flex-1 justify-start"
                    disabled={entry?.busy || deleteBusy}
                    onClick={() => {
                      void openConversation(p, c.id);
                      setHistoryOpen(false);
                    }}
                  >
                    <span className="truncate">{c.title}</span>
                  </Button>
                  <Button
                    variant="danger-outline"
                    size="icon"
                    title={t("ai.history_delete")}
                    disabled={entry?.busy || deleteBusy}
                    onClick={() => setDeleting(c.id)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                  {deleting === c.id && (
                    <div className="flex gap-1">
                      <Button
                        variant="danger-outline"
                        disabled={deleteBusy}
                        onClick={async () => {
                          setDeleteBusy(true);
                          try {
                            await removeConversation(p, c.id);
                            setDeleting(null);
                          } catch {
                            /* history remains available for retry */
                          } finally {
                            setDeleteBusy(false);
                          }
                        }}
                      >
                        {t("ai.history_confirm_delete")}
                      </Button>
                      <Button
                        variant="ghost"
                        disabled={deleteBusy}
                        onClick={() => setDeleting(null)}
                      >
                        {t("common.cancel")}
                      </Button>
                    </div>
                  )}
                </div>
              ))}
              {history?.cursor && (
                <Button
                  variant="ghost"
                  disabled={history.loading}
                  onClick={() => void listHistory(p, true)}
                >
                  {t("ai.history_more")}
                </Button>
              )}
            </div>
          )}
          {entry?.olderCursor && entry.sessionId && (
            <Button
              variant="ghost"
              disabled={entry.busy}
              onClick={() => void openConversation(p, entry.sessionId!, true)}
            >
              {t("ai.history_earlier")}
            </Button>
          )}
          <div className="max-h-[45vh] overflow-y-auto space-y-3" aria-live="polite">
            {entry?.messages.map((m, i) => (
              <div
                key={i}
                className={
                  m.role === "user"
                    ? "ml-8 rounded-lg bg-muted p-3 text-sm"
                    : "mr-4 text-sm leading-6"
                }
              >
                {m.role === "result" ? (
                  <span className="text-emerald-600 dark:text-emerald-400">
                    {t("ai.assistant_success")} {m.text}
                  </span>
                ) : m.role === "user" ? (
                  <span className="whitespace-pre-wrap">
                    {m.text}
                    {m.state && m.state !== "COMPLETE" && (
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {t("ai.history_incomplete")}
                      </span>
                    )}
                  </span>
                ) : (
                  <AssistantMessage text={m.text} />
                )}
              </div>
            ))}
            {(!entry?.messages.length || suggestionsOpen) && (
              <div className="space-y-2">
                {tools
                  .filter((x) =>
                    ["search_issues", "get_project_summary", "create_issue"].includes(x),
                  )
                  .map((tool) => (
                    <Button
                      key={tool}
                      variant="secondary"
                      className="w-full justify-start"
                      disabled={entry?.busy || !!entry?.pending}
                      onClick={() => {
                        setDraft(t("ai.assistant_" + tool));
                        setSuggestionsOpen(false);
                      }}
                    >
                      {t("ai.assistant_" + tool)}
                    </Button>
                  ))}
              </div>
            )}
          </div>
          {entry?.pending && (
            <div className="border-t pt-3 space-y-3">
              <p className="font-medium text-sm">{t("ai.assistant_review")}</p>
              <dl className="max-h-52 overflow-y-auto text-sm space-y-2">
                {(
                  entry.pending.preview ?? [
                    {
                      field: "title",
                      value: entry.pending.payload.title ?? entry.pending.before?.title,
                      before: undefined,
                    },
                  ]
                ).map((row) => (
                  <div key={row.field} className="grid grid-cols-[100px_minmax(0,1fr)] gap-3">
                    <dt className="text-muted-foreground">
                      {t("ai.assistant_field_" + row.field)}
                    </dt>
                    <dd className="wrap-break-word whitespace-pre-wrap">
                      {row.before !== undefined && (
                        <span className="line-through text-muted-foreground mr-2">
                          {formatPreview(row.field, row.before)}
                        </span>
                      )}
                      {formatPreview(row.field, row.value)}
                    </dd>
                  </div>
                ))}
              </dl>
              <div className="flex justify-end gap-2">
                <Button variant="secondary" disabled={entry.busy} onClick={() => cancel(p)}>
                  {t("common.cancel")}
                </Button>
                <Button disabled={entry.busy} onClick={() => void confirm(p)}>
                  {t("ai.assistant_confirm")}
                </Button>
              </div>
            </div>
          )}
          {entry?.error && (
            <p role="alert" className="text-destructive text-sm">
              {t(entry.error)}
            </p>
          )}
          {entry?.busy && (
            <p className="text-muted-foreground text-sm">{t("ai.assistant_processing")}</p>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
            className="flex gap-2 border-t pt-3"
          >
            <textarea
              aria-label={t("ai.assistant_input")}
              placeholder={t("ai.assistant_input")}
              maxLength={4000}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="min-w-0 flex-1 resize-none rounded-md border bg-background p-2 text-sm"
              disabled={!tools.length || entry?.busy || !!entry?.pending}
            />
            <Button
              type="submit"
              disabled={!tools.length || !draft.trim() || entry?.busy || !!entry?.pending}
              aria-label={t("ai.assistant_send")}
            >
              <Send className="size-4" />
            </Button>
          </form>
        </div>
      </Modal>
    </>
  );
}
