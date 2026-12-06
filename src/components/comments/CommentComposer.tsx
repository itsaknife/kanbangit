"use client";
import { useTranslation } from "@/providers/LanguageProvider";
import { useId, useRef, useState } from "react";
import { AtSign, Bold, Code2, Italic, Link2, List, ListOrdered } from "lucide-react";
import { Button } from "@/components/ui";
import type { RepositoryMember } from "@/types/repository.types";
import type { CommentSubmissionResult } from "@/types/collaboration.types";
import { wrapSelection, mentionQuery, insertMention } from "@/utils/commentEditor";
import { getErrorMessage, cn } from "@/utils";
import { CommentContent } from "./CommentContent";
import { CommentFilePicker } from "./CommentFilePicker";
export function CommentComposer({
  initialContent = "",
  members,
  busy: externalBusy,
  attachmentsEnabled = false,
  onSave,
  onCancel,
}: {
  initialContent?: string;
  members: RepositoryMember[];
  busy: boolean;
  attachmentsEnabled?: boolean;
  onSave: (
    content: string,
    files: File[],
    commentId?: string,
  ) => Promise<CommentSubmissionResult | void>;
  onCancel?: () => void;
}) {
  const t = useTranslation();
  const [content, setContent] = useState(initialContent),
    [preview, setPreview] = useState(false),
    [caret, setCaret] = useState(0),
    [active, setActive] = useState(0),
    [dismissed, setDismissed] = useState(false),
    [error, setError] = useState<string | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [savedCommentId, setSavedCommentId] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const submitLock = useRef(false);
  const busy = externalBusy || submitting;
  const field = useRef<HTMLTextAreaElement>(null);
  const editorId = useId();
  const query = preview || dismissed ? null : mentionQuery(content, caret);
  const suggestions = query
    ? members.filter((m) => m.isActive && m.login.toLowerCase().includes(query.query)).slice(0, 8)
    : [];
  const selectMention = (member: RepositoryMember) => {
    if (!query || !member.userId) return;
    const next = insertMention(content, query.start, query.end, member.login, member.userId);
    setContent(next.value);
    setCaret(next.caret);
    setDismissed(true);
    requestAnimationFrame(() => {
      field.current?.focus();
      field.current?.setSelectionRange(next.caret, next.caret);
    });
  };
  const format = (prefix: string, suffix?: string, placeholder?: string) => {
    setPreview(false);
    const next = wrapSelection(
      content,
      field.current?.selectionStart ?? content.length,
      field.current?.selectionEnd ?? content.length,
      prefix,
      suffix,
      placeholder ?? t("common.text"),
    );
    setContent(next.value);
    setCaret(next.end);
    requestAnimationFrame(() => {
      field.current?.focus();
      field.current?.setSelectionRange(next.start, next.end);
    });
  };
  const controls = [
    { label: t("comments.bold"), icon: Bold, prefix: "**", suffix: "**" },
    { label: t("comments.italic"), icon: Italic, prefix: "*", suffix: "*" },
    { label: t("comments.insertLink"), icon: Link2, prefix: "[", suffix: "](https://)" },
    { label: t("comments.bulletedList"), icon: List, prefix: "\n- ", suffix: "" },
    { label: t("comments.numberedList"), icon: ListOrdered, prefix: "\n1. ", suffix: "" },
    { label: "Code", icon: Code2, prefix: "\n```\n", suffix: "\n```\n" },
  ];
  return (
    <form
      className="space-y-3"
      aria-busy={busy}
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy || submitLock.current || !content.trim()) return;
        submitLock.current = true;
        setSubmitting(true);
        setError(null);
        try {
          const result = await onSave(content, files, savedCommentId);
          if (result?.uploadError) {
            setSavedCommentId(result.commentId);
            setFiles(result.remainingFiles);
            setError(result.uploadError);
            return;
          }
          setContent("");
          setCaret(0);
          setFiles([]);
          setSavedCommentId(undefined);
          setPreview(false);
        } catch (err) {
          setError(getErrorMessage(err));
        } finally {
          submitLock.current = false;
          setSubmitting(false);
        }
      }}
    >
      <div className="rounded-lg border bg-card">
        <div className="flex flex-wrap items-center gap-1 border-b px-2 py-1.5">
          {controls.map(({ label, icon: Icon, prefix, suffix }) => (
            <Button
              key={label}
              size="sm"
              variant="ghost"
              title={label}
              aria-label={label}
              disabled={busy}
              onClick={() => format(prefix, suffix)}
            >
              <Icon className="h-3.5 w-3.5" />
            </Button>
          ))}
          <Button
            variant="ghost"
            size="sm"
            title={t("comments.mentionAMember")}
            aria-label={t("comments.mentionAMember")}
            disabled={busy}
            onClick={() => {
              setPreview(false);
              const pos = field.current?.selectionStart ?? content.length;
              const value = content.slice(0, pos) + " @" + content.slice(pos);
              setContent(value);
              setCaret(pos + 2);
              setDismissed(false);
              requestAnimationFrame(() => {
                field.current?.focus();
                field.current?.setSelectionRange(pos + 2, pos + 2);
              });
            }}
          >
            <AtSign className="h-3.5 w-3.5" />
          </Button>
          <Button
            className="ml-auto"
            variant="ghost"
            size="sm"
            aria-pressed={preview}
            onClick={() => setPreview(!preview)}
          >
            {preview ? t("comments.write") : t("comments.preview")}
          </Button>
        </div>
        {preview ? (
          <div className="min-h-36 px-4 py-2">
            <CommentContent content={content || t("comments.noContentYet")} />
          </div>
        ) : (
          <div className="relative">
            <textarea
              ref={field}
              role="combobox"
              aria-autocomplete="list"
              aria-label={t("comments.commentContent")}
              aria-controls={editorId + "-mentions"}
              aria-expanded={!!query}
              aria-activedescendant={
                query && suggestions[active] ? editorId + "-" + suggestions[active].id : undefined
              }
              className="min-h-36 w-full resize-y bg-transparent px-4 py-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              maxLength={50000}
              required
              value={content}
              disabled={busy}
              placeholder={t("comments.writeACommentTypeToMentionA")}
              onChange={(e) => {
                setContent(e.target.value);
                setCaret(e.target.selectionStart);
                setActive(0);
                setDismissed(false);
              }}
              onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
              onKeyDown={(e) => {
                if (!query) return;
                if (e.key === "Escape") {
                  e.preventDefault();
                  setDismissed(true);
                }
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  setActive(
                    (i) =>
                      (i + (e.key === "ArrowDown" ? 1 : -1) + Math.max(suggestions.length, 1)) %
                      Math.max(suggestions.length, 1),
                  );
                }
                if (e.key === "Enter" && suggestions[active]?.userId) {
                  e.preventDefault();
                  selectMention(suggestions[active]);
                }
              }}
            />
            {query && (
              <div
                id={editorId + "-mentions"}
                role="listbox"
                aria-label={t("comments.projectMembers")}
                className="absolute bottom-3 left-3 z-20 max-h-64 w-72 overflow-y-auto rounded-lg border bg-popover p-1 shadow-lg"
              >
                {suggestions.length ? (
                  suggestions.map((member, i) => (
                    <button
                      key={member.id}
                      id={editorId + "-" + member.id}
                      role="option"
                      aria-selected={active === i}
                      disabled={!member.userId}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => selectMention(member)}
                      className={cn(
                        "flex w-full flex-col rounded-md px-3 py-2 text-left text-sm disabled:opacity-50",
                        active === i ? "bg-accent" : "hover:bg-accent",
                      )}
                    >
                      <span>@{member.login}</span>
                      {!member.userId && (
                        <span className="text-xs text-muted-foreground">
                          {t("comments.hasNotSignedInToKanbanGit")}
                        </span>
                      )}
                    </button>
                  ))
                ) : (
                  <p className="px-3 py-3 text-xs text-muted-foreground">
                    {t("comments.noMembersFound")}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        {attachmentsEnabled && (
          <CommentFilePicker files={files} disabled={busy} onChange={setFiles} />
        )}
        <div className="ml-auto flex shrink-0 gap-2">
          {onCancel && (
            <Button variant="secondary" size="sm" disabled={busy} onClick={onCancel}>
              {t("common.cancel")}
            </Button>
          )}
          <Button type="submit" size="sm" loading={busy} disabled={!content.trim()}>
            {onCancel
              ? t("comments.saveComment")
              : savedCommentId
                ? t("comments.finishComment")
                : t("comments.sendComment")}
          </Button>
        </div>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {savedCommentId && (
            <span className="mb-1 block">{t("comments.commentSavedUploadsPending")}</span>
          )}
          {t(error)}
        </p>
      )}
    </form>
  );
}
