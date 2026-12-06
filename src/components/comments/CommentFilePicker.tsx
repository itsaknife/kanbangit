"use client";
import { useRef, useState } from "react";
import { FileText, ImageIcon, Paperclip, X } from "lucide-react";
import { Button } from "@/components/ui";
import { useTranslation } from "@/providers/LanguageProvider";
import {
  COMMENT_ATTACHMENT_ACCEPT,
  commentFileKey,
  mergeCommentFiles,
} from "@/utils/commentAttachments";
import { getErrorMessage } from "@/utils";

export function CommentFilePicker({
  files,
  disabled,
  onChange,
}: {
  files: File[];
  disabled: boolean;
  onChange: (files: File[]) => void | Promise<void>;
}) {
  const t = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="min-w-0 space-y-2">
      <input
        ref={input}
        type="file"
        multiple
        accept={COMMENT_ATTACHMENT_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        disabled={disabled}
        aria-label={t("comments.attachFiles")}
        onChange={async (event) => {
          const added = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = "";
          if (!added.length) return;
          setError(null);
          try {
            await onChange(mergeCommentFiles(files, added));
          } catch (err) {
            setError(getErrorMessage(err));
          }
        }}
      />
      <Button
        variant="secondary"
        size="sm"
        disabled={disabled}
        title={t("comments.attachImagesOrSourceFilesUpTo")}
        onClick={() => input.current?.click()}
      >
        <Paperclip className="h-3.5 w-3.5" />
        {t("comments.attachFiles")}
      </Button>
      {files.length > 0 && (
        <ul aria-label={t("comments.pendingAttachments")} className="flex flex-wrap gap-2">
          {files.map((file) => {
            const Icon = file.type.startsWith("image/") ? ImageIcon : FileText;
            return (
              <li
                key={commentFileKey(file)}
                className="flex min-w-0 max-w-full items-center gap-2 rounded-md border bg-muted/40 py-1 pl-2.5 pr-1 text-xs"
              >
                <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                <span className="max-w-52 truncate">{file.name}</span>
                <span className="shrink-0 text-muted-foreground">
                  {Math.ceil(file.size / 1024)} KB
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 text-destructive"
                  disabled={disabled}
                  title={t("comments.removePendingFile", { value0: file.name })}
                  aria-label={t("comments.removePendingFile", { value0: file.name })}
                  onClick={() =>
                    onChange(files.filter((item) => commentFileKey(item) !== commentFileKey(file)))
                  }
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {t(error)}
        </p>
      )}
    </div>
  );
}
