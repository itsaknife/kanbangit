"use client";
import { Tooltip } from "@/components/ui/Tooltip";
import { useTranslation } from "@/providers/LanguageProvider";
import { STATUS_TITLES } from "@/constants";
import { DASHBOARD_COLORS, workloadSegments } from "@/utils/dashboard";
import type { MemberWorkload } from "@/types";
export function MemberWorkloadChart({
  data,
  unassigned,
}: {
  data: MemberWorkload[];
  unassigned: MemberWorkload;
}) {
  const t = useTranslation();
  const maxTotal = Math.max(1, unassigned.total, ...data.map((row) => row.total));
  const renderRow = (row: MemberWorkload) => (
    <div
      key={row.id ?? "unassigned"}
      className="grid grid-cols-[minmax(7rem,10rem)_1fr_2rem] items-center gap-3 text-xs"
    >
      <Tooltip content={row.name}>
        <span className="truncate">{row.id ? row.name : t("issues.unassigned2")}</span>
      </Tooltip>
      <div
        className="flex h-6 overflow-hidden rounded bg-muted/40"
        role="img"
        aria-label={`${row.name}: ${row.total}`}
      >
        <div className="flex h-full" style={{ width: `${(row.total / maxTotal) * 100}%` }}>
          {workloadSegments(row)
            .filter((s) => s.count)
            .map((segment) => (
              <Tooltip
                key={segment.status}
                content={`${t(STATUS_TITLES[segment.status])}: ${segment.count} (${segment.width.toFixed(1)}%)`}
              >
                <div
                  style={{ width: `${segment.width}%`, backgroundColor: segment.color }}
                  role="img"
                  tabIndex={0}
                  aria-label={`${t(STATUS_TITLES[segment.status])}: ${segment.count} (${segment.width.toFixed(1)}%)`}
                />
              </Tooltip>
            ))}
        </div>
      </div>
      <span className="text-right tabular-nums">{row.total}</span>
    </div>
  );
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-x-4 gap-y-2 text-[11px] text-muted-foreground">
        {Object.entries(DASHBOARD_COLORS).map(([status, color]) => (
          <span key={status} className="flex items-center gap-1.5">
            <span className="size-2 rounded-sm" style={{ backgroundColor: color }} />
            {t(STATUS_TITLES[status as keyof typeof STATUS_TITLES])}
          </span>
        ))}
      </div>
      <div className="max-h-96 space-y-3 overflow-y-auto pr-1">{data.map(renderRow)}</div>
      <div className="border-t pt-3">{renderRow(unassigned)}</div>
    </div>
  );
}
