"use client";
import { useNotificationsStore } from "@/stores/notifications.store";
import { useTranslation } from "@/providers/LanguageProvider";
import { Tooltip } from "@/components/ui";
export function ProjectNotificationBadge({ projectId }: { projectId: string }) {
  const count = useNotificationsStore((s) => s.counts[projectId] ?? 0);
  const t = useTranslation();
  if (!count) return null;
  const label = t("notifications.notificationsUnread", { value0: count });
  return (
    <Tooltip content={label}>
      <span
        aria-label={label}
        className="inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-medium text-white"
      >
        {count > 99 ? "99+" : count}
      </span>
    </Tooltip>
  );
}
