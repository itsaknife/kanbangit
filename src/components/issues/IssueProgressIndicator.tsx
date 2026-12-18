"use client";

import { useTranslation } from "@/providers/LanguageProvider";
import { Tooltip } from "@/components/ui/Tooltip";

interface IssueProgressIndicatorProps {
  progress: number;
  size?: number;
}

/** Compact, read-only progress ring for issue summaries. */
export function IssueProgressIndicator({ progress, size = 30 }: IssueProgressIndicatorProps) {
  const t = useTranslation();
  const normalized = Math.min(100, Math.max(0, progress));
  const radius = 13;
  const circumference = 2 * Math.PI * radius;

  return (
    <Tooltip content={`${t("issues.progress")}: ${normalized}%`}>
      <span
        role="img"
        aria-label={`${t("issues.progress")}: ${normalized}%`}
        className="relative inline-grid shrink-0 place-items-center text-[9px] font-medium tabular-nums text-foreground"
        style={{ width: size, height: size }}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 32 32"
          className="absolute inset-0 -rotate-90"
          fill="none"
        >
          <circle cx="16" cy="16" r={radius} className="stroke-muted" strokeWidth="3" />
          <circle
            cx="16"
            cy="16"
            r={radius}
            className="stroke-primary transition-[stroke-dashoffset]"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - normalized / 100)}
          />
        </svg>
        <span>{normalized}%</span>
      </span>
    </Tooltip>
  );
}
