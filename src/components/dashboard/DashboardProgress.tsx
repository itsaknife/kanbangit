"use client";

import { useState } from "react";
import { useTranslation } from "@/providers/LanguageProvider";
import type { ProgressMetrics } from "@/types/dashboard.types";
import { ProgressChart } from "./DashboardCharts";
import { cn } from "@/utils";

export function DashboardProgress({
  progress,
  personalProgress,
}: {
  progress: ProgressMetrics;
  personalProgress: ProgressMetrics;
}) {
  const t = useTranslation();
  const [scope, setScope] = useState<"project" | "personal">("project");
  const current = scope === "project" ? progress : personalProgress;
  const options = [
    {
      id: "project" as const,
      label: "dashboard.progress",
      metrics: progress,
      caption: "dashboard.projectCompletion",
    },
    {
      id: "personal" as const,
      label: "dashboard.myProgress",
      metrics: personalProgress,
      caption: "dashboard.assignedCompletion",
    },
  ];
  return (
    <div className="space-y-4">
      <div
        className="grid grid-cols-1 gap-2 sm:grid-cols-2"
        role="group"
        aria-label={t("dashboard.progressScope")}
      >
        {options.map(({ id, label, metrics, caption }) => (
          <button
            key={id}
            type="button"
            aria-pressed={scope === id}
            onClick={() => setScope(id)}
            className={cn(
              "min-w-0 space-y-1 rounded-md border-b-2 p-3 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              scope === id ? "border-emerald-500 bg-muted/30" : "border-transparent",
            )}
          >
            <span className="block text-xs text-muted-foreground">{t(label)}</span>
            <span className="block text-2xl font-semibold tabular-nums">
              {metrics.percentage.toFixed(1)}%
            </span>
            <span className="block text-xs text-muted-foreground">
              {t(caption, { completed: metrics.completed, total: metrics.total })}
            </span>
          </button>
        ))}
      </div>
      <ProgressChart
        data={current.series}
        label={scope === "project" ? "dashboard.progress" : "dashboard.myProgress"}
      />
      {current.historyIncomplete && (
        <p className="text-xs text-muted-foreground">{t("dashboard.incompleteHistory")}</p>
      )}
    </div>
  );
}
