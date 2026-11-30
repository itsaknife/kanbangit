"use client";
import { useTranslation } from "@/providers/LanguageProvider";
import { useCallback, useEffect, useState } from "react";
import { Bell, CheckCheck, Trash2, Settings } from "lucide-react";
import Link from "next/link";
import {
  Button,
  ErrorMessage,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Spinner,
  Tooltip,
} from "@/components/ui";
import { useNotificationsStore } from "@/stores/notifications.store";
import { getErrorMessage } from "@/utils";
import { NotificationRow } from "./NotificationRow";
export function MentionNotifications({ projectId }: { projectId: string }) {
  const t = useTranslation();
  const [open, setOpen] = useState(false),
    [error, setError] = useState<string | null>(null);
  const stored = useNotificationsStore((s) => s.data);
  const data = stored.filter((item) => item.repositoryId === projectId);
  const unread = useNotificationsStore((s) => (s.projectId === projectId ? s.unreadCount : 0)),
    loading = useNotificationsStore((s) => s.loading),
    loadError = useNotificationsStore((s) => s.error);
  const loadProject = useNotificationsStore((s) => s.load),
    read = useNotificationsStore((s) => s.read),
    readAll = useNotificationsStore((s) => s.readAll);
  const remove = useNotificationsStore((s) => s.remove);
  const deleting = useNotificationsStore((s) => s.deleting);
  const [selected, setSelected] = useState<string[]>([]);
  const load = useCallback(() => loadProject(projectId), [loadProject, projectId]);
  const selectedIds = selected.filter((id) => data.some((n) => n.id === id));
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
      <PopoverContent
        align="end"
        padding="none"
        collisionPadding={8}
        className="flex max-h-[var(--radix-popover-content-available-height)] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden"
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b px-3 py-2">
          <h2 className="flex items-center gap-2 text-xs font-semibold">
            {t("common.notifications")}
            {unread > 0 && (
              <span className="rounded-full bg-emerald-500/10 px-1.5 py-0.5 text-[10px] text-emerald-700 dark:text-emerald-400">
                {unread}
              </span>
            )}
          </h2>
          <Tooltip content={t("notifications.settings")}>
            <Link
              href={`/projects/${projectId}/settings/notifications`}
              onClick={() => setOpen(false)}
              aria-label={t("notifications.settings")}
              className="rounded p-1 text-muted-foreground hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Settings className="size-3.5" />
            </Link>
          </Tooltip>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
            disabled={!unread || loading || deleting}
            onClick={async () => {
              try {
                await readAll();
                setError(null);
              } catch (e) {
                setError(getErrorMessage(e));
              }
            }}
          >
            <CheckCheck className="size-3.5" />
            {t("notifications.markAllAsRead")}
          </Button>
        </div>
        <div className="min-h-0 max-h-96 space-y-1 overflow-y-auto p-1">
          {(loadError || error) && (
            <ErrorMessage message={loadError || error || ""} onRetry={load} />
          )}
          {loading && !data.length && (
            <div className="p-4">
              <Spinner />
            </div>
          )}
          {!loading && !data.length && !loadError && (
            <p className="px-3 py-6 text-center text-xs text-muted-foreground">
              {t("notifications.noNotificationsYet")}
            </p>
          )}
          {data.map((item) => (
            <NotificationRow
              key={item.id}
              item={item}
              busy={deleting}
              selected={selectedIds.includes(item.id)}
              onSelect={(checked) =>
                setSelected((current) =>
                  checked
                    ? current.includes(item.id)
                      ? current
                      : [...current, item.id]
                    : current.filter((id) => id !== item.id),
                )
              }
              onDelete={() => {
                void remove([item.id], true).then((success) => {
                  if (success) setSelected((ids) => ids.filter((id) => id !== item.id));
                });
              }}
              onOpen={() => {
                setOpen(false);
                void read(item.id).catch((e) => setError(getErrorMessage(e)));
              }}
            />
          ))}
        </div>
        {data.length > 0 && (
          <div className="flex shrink-0 justify-end border-t px-2 py-1.5">
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-xs text-destructive hover:text-destructive"
              loading={deleting}
              disabled={loading}
              onClick={async () => {
                if (await remove(selectedIds.length ? selectedIds : undefined)) setSelected([]);
              }}
            >
              <Trash2 className="size-3.5" />
              {selectedIds.length
                ? t("notifications.deleteSelected", { count: selectedIds.length })
                : t("notifications.deleteAll")}
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
