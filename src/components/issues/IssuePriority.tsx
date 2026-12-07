"use client";
import { ArrowDown, ArrowUp, ChevronsUp, Equal, Zap } from "lucide-react";
import { Tooltip } from "@/components/ui";
import { useTranslation } from "@/providers/LanguageProvider";
import type { IssuePriority as Priority } from "@/types/issue.types";
import { cn } from "@/utils";
const styles = {
  low: { icon: ArrowDown, color: "text-slate-500 dark:text-slate-400" },
  normal: { icon: Equal, color: "text-sky-600 dark:text-sky-400" },
  high: { icon: ArrowUp, color: "text-amber-700 dark:text-amber-400" },
  urgent: { icon: ChevronsUp, color: "text-orange-600 dark:text-orange-400" },
  immediate: { icon: Zap, color: "text-red-600 dark:text-red-400" },
} as const;
export function PriorityIcon({ priority }: { priority: Priority }) {
  const { icon: Icon, color } = styles[priority];
  return <Icon aria-hidden className={cn("size-3.5 shrink-0", color)} />;
}
export function IssuePriority({ priority = "normal" }: { priority?: Priority }) {
  const t = useTranslation();
  const label = t(`issues.priority_${priority}`);
  return (
    <Tooltip content={`${t("issues.priority")}: ${label}`}>
      <span
        className={cn(
          "inline-flex shrink-0 whitespace-nowrap text-xs",
          styles[priority].color,
        )}
      >
        {label}
      </span>
    </Tooltip>
  );
}
