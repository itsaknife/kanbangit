"use client";
import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  ArrowLeft,
  Bot,
  History,
  Lightbulb,
  LoaderCircle,
  Plus,
  Send,
  Square,
  X,
  RotateCcw,
} from "lucide-react";
import { Button, Tooltip } from "@/components/ui";
import { useAuth } from "@/hooks/useAuth";
import { useRepoId } from "@/hooks";
import { useLanguage, useTranslation } from "@/providers/LanguageProvider";
import { useAssistantStore } from "@/stores/assistant.store";
import { AssistantMessage } from "./AssistantMessage";
import { AssistantHistoryList } from "./AssistantHistoryList";
import { AssistantActionPreview } from "./AssistantActionPreview";
import { AssistantCreateIssueWizard } from "./AssistantCreateIssueWizard";

export function Assistant() {
  const { user } = useAuth();
  const p = useRepoId();
  const t = useTranslation();
  const { language } = useLanguage();
  const [visible, setVisible] = useState(false);
  const [view, setView] = useState<"chat" | "history">("chat");
  const [suggestions, setSuggestions] = useState(false);
  const [guidedCreate, setGuidedCreate] = useState(false);
  const [draft, setDraft] = useState("");
  const bottom = useRef<HTMLDivElement>(null);
  const previousProject = useRef(p);
  const entry = useAssistantStore((s) => s.byProject[p]);
  const capability = useAssistantStore((s) => s.capabilities[p]);
  const historyLoading = useAssistantStore((s) => s.history[p]?.loading);
  const loadingRecent = !entry?.messages.length && (historyLoading || capability?.loading);
  const send = useAssistantStore((s) => s.send);
  const stop = useAssistantStore((s) => s.stop);
  const recover = useAssistantStore((s) => s.recover);
  const reset = useAssistantStore((s) => s.reset);
  const loadCapabilities = useAssistantStore((s) => s.loadCapabilities);
  const latest = useAssistantStore((s) => s.latest);
  const openConversation = useAssistantStore((s) => s.open);
  const enabled = capability?.enabled !== false;
  const lastMessage = entry?.messages.at(-1);
  const tail = `${lastMessage?.role}:${lastMessage?.text}`;
  const chatting = entry?.processing === "chat";
  useEffect(() => {
    useAssistantStore.getState().initialize(user?.id);
  }, [user?.id]);
  useEffect(() => {
    if (previousProject.current !== p) {
      setGuidedCreate(false);
      setDraft("");
      setSuggestions(false);
    }
    if (previousProject.current !== p && visible) {
      void loadCapabilities(p);
      void latest(p);
    }
    previousProject.current = p;
  }, [p, visible, loadCapabilities, latest]);
  useEffect(() => {
    if (visible && view === "chat")
      bottom.current?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        block: "end",
      });
  }, [visible, view, tail, chatting, entry?.pending]);
  const changeOpen = (next: boolean) => {
    setVisible(next);
    if (next) {
      setView("chat");
      void loadCapabilities(p);
      void latest(p);
    }
  };
  const submit = () => {
    if (!draft.trim() || entry?.busy || entry?.pending || !enabled || loadingRecent) return;
    void send(p, draft.trim(), language);
    setDraft("");
    setSuggestions(false);
  };
  return (
    <Dialog.Root open={visible} onOpenChange={changeOpen} modal={false}>
      <Dialog.Trigger asChild>
        <Button
          size="icon"
          className="fixed bottom-6 right-5 z-40 h-14! w-14! rounded-full! shadow-lg"
          aria-label={t("ai.assistant_title")}
        >
          <Bot className="size-6" />
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Content
          onInteractOutside={(e) => e.preventDefault()}
          className="fixed bottom-[5.5rem] right-4 z-50 flex h-[min(680px,calc(100dvh-6rem))] w-[min(420px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border bg-background text-foreground shadow-2xl outline-none"
        >
          <header className="flex shrink-0 items-center gap-2 border-b px-3 py-2.5">
            <Tooltip content={t(view === "chat" ? "ai.history_title" : "common.back")}>
              <Button
                size="icon"
                variant="ghost"
                disabled={entry?.busy || !!entry?.recovery}
                onClick={() => {
                  setView(view === "chat" ? "history" : "chat");
                }}
                aria-label={t(view === "chat" ? "ai.history_title" : "common.back")}
              >
                {view === "chat" ? (
                  <History className="size-4" />
                ) : (
                  <ArrowLeft className="size-4" />
                )}
              </Button>
            </Tooltip>
            <div className="min-w-0 flex-1">
              <Dialog.Title className="text-sm font-semibold">
                {t(view === "chat" ? "ai.assistant_title" : "ai.history_title")}
              </Dialog.Title>
              <Dialog.Description className="text-xs text-muted-foreground">
                {t("ai.assistant_project_scope")}
              </Dialog.Description>
            </div>
            <Tooltip content={t("ai.assistant_new")}>
              <Button
                variant="ghost"
                size="icon"
                disabled={entry?.busy || !!entry?.recovery}
                aria-label={t("ai.assistant_new")}
                onClick={() => {
                  reset(p);
                  setDraft("");
                  setGuidedCreate(false);
                  setView("chat");
                  setSuggestions(true);
                }}
              >
                <Plus className="size-4" />
              </Button>
            </Tooltip>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t("common.close")}>
                <X className="size-4" />
              </Button>
            </Dialog.Close>
          </header>
          {view === "history" ? (
            <AssistantHistoryList
              projectId={p}
              onSelect={async (c) => {
                await openConversation(p, c);
                setView("chat");
                setSuggestions(false);
              }}
            />
          ) : (
            <>
              <div
                className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4"
                role="log"
                aria-label={t("ai.assistant_title")}
                aria-live="polite"
              >
                {entry?.olderCursor && entry.sessionId && (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={entry.busy}
                    onClick={() => void openConversation(p, entry.sessionId ?? "", true)}
                  >
                    {t("ai.history_earlier")}
                  </Button>
                )}
                {entry?.messages.map((m, i) => (
                  <div
                    key={m.requestId ?? i}
                    className={m.role === "user" ? "ml-8 space-y-1" : "mr-5 text-sm leading-6"}
                  >
                    {m.role === "user" ? (
                      <>
                        <div className="whitespace-pre-wrap break-words rounded-2xl rounded-br-sm bg-muted px-3 py-2.5 text-sm">
                          {m.text}
                        </div>
                        {(m.state === "FAILED" || m.state === "CANCELED") && !entry.recovery ? (
                          <div className="flex items-center justify-end gap-2 text-xs text-muted-foreground">
                            <span>
                              {t(
                                m.state === "FAILED"
                                  ? "ai.assistant_message_failed"
                                  : "ai.assistant_message_canceled",
                              )}
                            </span>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={entry.busy || !!entry.pending || !enabled}
                              onClick={() => void send(p, m.text, language)}
                            >
                              <RotateCcw className="size-3" />
                              {t("common.retry")}
                            </Button>
                          </div>
                        ) : null}
                      </>
                    ) : m.role === "receipt" ? (
                      <p className="text-muted-foreground">{t(m.text)}</p>
                    ) : m.role === "result" ? (
                      <p className="text-emerald-600 dark:text-emerald-400">
                        {t("ai.assistant_success")} {m.text}
                      </p>
                    ) : (
                      <AssistantMessage text={m.text} />
                    )}
                  </div>
                ))}
                {(entry?.busy || loadingRecent) && (
                  <div
                    role="status"
                    className="flex items-center gap-2.5 rounded-lg bg-muted/60 px-3 py-3 text-sm"
                  >
                    <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none text-emerald-600 dark:text-emerald-400" />
                    <span>
                      {t(
                        loadingRecent
                          ? "ai.assistant_loading"
                          : entry?.processing === "confirm"
                            ? "ai.assistant_confirming"
                            : entry?.processing === "recover"
                              ? "ai.assistant_recovering"
                              : entry?.processing === "cancel"
                                ? "ai.assistant_canceling"
                                : entry?.processing === "loading"
                                  ? "ai.assistant_loading"
                                  : "ai.assistant_processing",
                      )}
                    </span>
                  </div>
                )}
                {entry?.pending && <AssistantActionPreview projectId={p} />}
                {guidedCreate && !entry?.busy && enabled && (
                  <AssistantCreateIssueWizard
                    projectId={p}
                    language={language}
                    onCancel={() => setGuidedCreate(false)}
                    onSubmit={(message) => {
                      setGuidedCreate(false);
                      void send(p, message, language);
                    }}
                  />
                )}
                {entry?.recovery && (
                  <section className="space-y-2 rounded-lg border p-3 text-sm" role="status">
                    <p>{t(`ai.assistant_recovery_${entry.recovery.toLowerCase()}`)}</p>
                    <div className="flex flex-wrap justify-end gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={entry.busy}
                        onClick={() => void stop(p)}
                      >
                        {t("ai.assistant_stop")}
                      </Button>
                      <Button size="sm" disabled={entry.busy} onClick={() => void recover(p)}>
                        <RotateCcw className="size-3" />
                        {t("ai.assistant_check_request")}
                      </Button>
                    </div>
                  </section>
                )}
                {(!entry?.messages.length || suggestions) &&
                  !guidedCreate &&
                  !entry?.busy &&
                  enabled && (
                    <div className="space-y-2">
                      <p className="text-xs text-muted-foreground">
                        {t("ai.assistant_suggestions")}
                      </p>
                      {capability?.tools
                        .filter((x) =>
                          [
                            "search_issues",
                            "get_project_summary",
                            "create_issue",
                            "update_issue",
                            "change_issue_status",
                          ].includes(x),
                        )
                        .map((tool) => (
                          <Button
                            key={tool}
                            size="sm"
                            variant="secondary"
                            className="h-auto w-full justify-start whitespace-normal py-2 text-left"
                            disabled={!!entry?.pending}
                            onClick={() => {
                              if (tool === "create_issue") {
                                setGuidedCreate(true);
                                setDraft("");
                                setSuggestions(false);
                              } else {
                                setDraft(t("ai.assistant_suggestion_" + tool));
                                setSuggestions(false);
                              }
                            }}
                          >
                            {t("ai.assistant_suggestion_" + tool)}
                          </Button>
                        ))}
                    </div>
                  )}
                {!enabled && !capability?.error && (
                  <p
                    role="status"
                    className="rounded-lg bg-muted p-3 text-sm text-muted-foreground"
                  >
                    {t("ai.assistant_disabled")}
                  </p>
                )}
                {(entry?.error || capability?.error) && (
                  <p role="alert" className="text-xs text-destructive">
                    {t(entry?.error ?? capability?.error ?? "")}
                  </p>
                )}
                <div ref={bottom} />
              </div>
              <footer className="shrink-0 space-y-2 border-t p-3">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    submit();
                  }}
                  className="rounded-xl border bg-muted/20 p-2 focus-within:ring-1 focus-within:ring-ring"
                >
                  <textarea
                    value={draft}
                    maxLength={4000}
                    rows={2}
                    aria-label={t("ai.assistant_input")}
                    placeholder={t("ai.assistant_input")}
                    disabled={
                      !enabled ||
                      entry?.busy ||
                      !!entry?.pending ||
                      !!entry?.recovery ||
                      guidedCreate ||
                      capability?.loading ||
                      loadingRecent
                    }
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                        e.preventDefault();
                        submit();
                      }
                    }}
                    className="max-h-28 min-h-12 w-full resize-none bg-transparent px-1 text-sm outline-none disabled:opacity-50"
                  />
                  <div className="flex items-center justify-between">
                    <Tooltip content={t("ai.assistant_suggestions")}>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={t("ai.assistant_suggestions")}
                        disabled={!enabled || entry?.busy || !!entry?.pending}
                        onClick={() => setSuggestions(!suggestions)}
                      >
                        <Lightbulb className="size-4" />
                      </Button>
                    </Tooltip>
                    {entry?.processing === "chat" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => void stop(p)}
                      >
                        <Square className="size-3 fill-current" />
                        {t("ai.assistant_stop")}
                      </Button>
                    ) : (
                      <Button
                        size="icon"
                        type="submit"
                        aria-label={t("ai.assistant_send")}
                        disabled={
                          !enabled ||
                          !draft.trim() ||
                          entry?.busy ||
                          !!entry?.pending ||
                          !!entry?.recovery ||
                          guidedCreate ||
                          capability?.loading ||
                          loadingRecent
                        }
                      >
                        <Send className="size-4" />
                      </Button>
                    )}
                  </div>
                </form>
              </footer>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
