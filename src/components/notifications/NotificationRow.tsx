"use client";
import Link from "next/link";
import { AtSign, Bell, CalendarClock, GitBranch, UserPlus, Users, X } from "lucide-react";
import { Button, Checkbox } from "@/components/ui";
import type { MentionNotification } from "@/types/collaboration.types";
import { useTranslation } from "@/providers/LanguageProvider";
import { cn, formatDateTime } from "@/utils";
import {
  notificationCategory,
  notificationHref,
  notificationTitle,
  notificationMessage,
} from "@/utils/notification";

const kinds = {
  MENTION: { icon: AtSign, color: "bg-violet-500/10 text-violet-600 dark:text-violet-400" },
  ASSIGNMENT: { icon: UserPlus, color: "bg-blue-500/10 text-blue-600 dark:text-blue-400" },
  STATUS: { icon: GitBranch, color: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" },
  DEADLINE: { icon: CalendarClock, color: "bg-amber-500/10 text-amber-700 dark:text-amber-400" },
  PROJECT_MEMBER: { icon: Users, color: "bg-cyan-500/10 text-cyan-700 dark:text-cyan-400" },
};
export function NotificationRow({
  item,
  onOpen,
  selected = false,
  onSelect,
  onDelete,
  busy = false,
}: {
  item: MentionNotification;
  onOpen: () => void;
  selected?: boolean;
  onSelect?: (checked: boolean) => void;
  onDelete?: () => void;
  busy?: boolean;
}) {
  const t = useTranslation();
  const kind = kinds[item.type ?? "MENTION"] ?? {
    icon: Bell,
    color: "bg-muted text-muted-foreground",
  };
  const Icon = kind.icon;
  const title =
    item.issue?.title ||
    t(item.type === "PROJECT_MEMBER" ? notificationCategory(item) : notificationTitle(item));
  const message = notificationMessage(item, t);
  return (
    <div
      className={cn(
        "flex min-w-0 items-start rounded-md hover:bg-accent",
        !item.readAt && "bg-accent/40",
      )}
    >
      {onSelect && (
        <div className="pl-2 pt-3.5">
          <Checkbox
            checked={selected}
            disabled={busy}
            onCheckedChange={onSelect}
            aria-label={t("notifications.selectNotification", { title })}
          />
        </div>
      )}
      <Link
        href={notificationHref(item)}
        onClick={onOpen}
        className={cn(
          "flex min-w-0 flex-1 gap-2.5 rounded-md p-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        )}
      >
        <span
          className={cn(
            "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md",
            kind.color,
          )}
        >
          <Icon aria-hidden className="size-3.5" />
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
            <span className="min-w-0 flex-1 truncate">{t(notificationCategory(item))}</span>
            {!item.readAt && (
              <span
                aria-label={t("notifications.unread")}
                className="size-1.5 shrink-0 rounded-full bg-emerald-500"
              />
            )}
          </div>
          <p
            className={cn(
              "line-clamp-2 break-words text-xs leading-5",
              !item.readAt && "font-medium",
            )}
          >
            {title}
          </p>
          {message && message !== title && (
            <p className="line-clamp-2 break-words text-xs text-muted-foreground">{message}</p>
          )}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-muted-foreground">
            {item.issue && (
              <span className="rounded border px-1 py-0.5 font-mono">{item.issue.issueCode}</span>
            )}
            <time dateTime={item.createdAt}>{formatDateTime(item.createdAt)}</time>
          </div>
        </div>
      </Link>
      {onDelete && (
        <Button
          variant="ghost"
          size="icon"
          disabled={busy}
          onClick={onDelete}
          aria-label={t("notifications.deleteNotification")}
          title={t("notifications.deleteNotification")}
          className="mr-1 mt-1.5 h-6 w-6 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
        >
          <X className="size-3.5" />
        </Button>
      )}
    </div>
  );
}
