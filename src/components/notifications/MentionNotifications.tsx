"use client";
import { useTranslation } from "@/providers/LanguageProvider";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import {
  Button,
  ErrorMessage,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Spinner,
} from "@/components/ui";
import { useNotificationsStore } from "@/stores/notifications.store";
import { formatDateTime, getErrorMessage } from "@/utils";
import { notificationHref, notificationTitle } from "@/utils/notification";
export function MentionNotifications() {
  const t = useTranslation();
  const [open, setOpen] = useState(false),
    [error, setError] = useState<string | null>(null);
  const data = useNotificationsStore((s) => s.data),
    unread = useNotificationsStore((s) => s.unreadCount),
    loading = useNotificationsStore((s) => s.loading),
    loadError = useNotificationsStore((s) => s.error);
  const load = useNotificationsStore((s) => s.load),
    read = useNotificationsStore((s) => s.read),
    readAll = useNotificationsStore((s) => s.readAll);
  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 30000);
    const focus = () => void load();
    window.addEventListener("focus", focus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", focus);
    };
  }, [load]);
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) void load();
      }}
    >
      <PopoverTrigger asChild>
        <Button
          size="icon"
          variant="ghost"
          className="relative"
          aria-label={t("notifications.notificationsUnread", { value0: unread })}
          title={t("common.notifications")}
        >
          <Bell className="h-3.5 w-3.5" />
          {unread > 0 && (
            <span className="absolute -right-1 -top-1 min-w-4 rounded-full bg-primary px-1 text-[10px] text-primary-foreground">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(24rem,calc(100vw-2rem))] p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h2 className="text-sm font-semibold">{t("common.notifications")}</h2>
          <Button
            variant="ghost"
            size="sm"
            disabled={!unread || loading}
            onClick={async () => {
              try {
                await readAll();
                setError(null);
              } catch (e) {
                setError(getErrorMessage(e));
              }
            }}
          >
            {t("notifications.markAllAsRead")}
          </Button>
        </div>
        <div className="max-h-96 overflow-y-auto p-2">
          {(loadError || error) && (
            <ErrorMessage message={loadError || error || ""} onRetry={load} />
          )}
          {loading && !data.length && (
            <div className="p-5">
              <Spinner />
            </div>
          )}
          {!loading && !data.length && !loadError && (
            <p className="p-6 text-center text-sm text-muted-foreground">
              {t("notifications.noNotificationsYet")}
            </p>
          )}
          {data.map((item) => (
            <Link
              key={item.id}
              href={notificationHref(item)}
              className="block rounded-md px-3 py-3 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => {
                setOpen(false);
                void read(item.id).catch((e) => setError(getErrorMessage(e)));
              }}
            >
              <p className="text-sm">
                {!item.readAt && (
                  <span className="mr-2 inline-block h-1.5 w-1.5 rounded-full bg-primary" />
                )}
                {t(notificationTitle(item))}
                {item.issue && (
                  <>
                    {" "}
                    · <strong>{item.issue.issueCode}</strong>
                  </>
                )}
              </p>
              <p className="mt-1 break-words text-xs text-muted-foreground">
                {item.message || item.issue?.title}
              </p>
              <time className="mt-1 block text-[11px] text-muted-foreground">
                {formatDateTime(item.createdAt)}
              </time>
            </Link>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
