"use client";
import { useTranslation } from "@/providers/LanguageProvider";

import { Button, Input, Popover, PopoverContent, PopoverTrigger, Select } from "@/components/ui";
import { Filter } from "lucide-react";
import { useEffect } from "react";
import { ALL, BOARD_COLUMNS } from "@/constants";
import { STATUS_STYLES } from "@/constants/issues";
import { useRepoId } from "@/hooks";
import { useTrackersStore } from "@/stores/trackers.store";
import { TrackerIcon } from "@/components/repositories/TrackerIcon";
import type { IssueFilters } from "@/types";
import { DateRangePicker } from "@/components/dashboard";
import { ISSUE_PRIORITIES } from "@/utils/issuePriority";
import { PriorityIcon } from "./IssuePriority";

interface IssueFilterBarProps {
  value: IssueFilters;
  /** Danh sách tài khoản có thể chọn để lọc theo người được giao. */
  assignees: string[];
  onChange: (value: IssueFilters) => void;
  onReset: () => void;
}

/** Bộ lọc dùng chung cho Kanban và danh sách issue. */
export function IssueFilterBar({ value, assignees, onChange, onReset }: IssueFilterBarProps) {
  const t = useTranslation();
  const repoId = useRepoId();
  const trackerState = useTrackersStore((s) => s.byRepository[repoId]);
  const fetchTrackers = useTrackersStore((s) => s.fetch);
  useEffect(() => {
    void fetchTrackers(repoId);
  }, [repoId, fetchTrackers]);
  const activeFilterCount =
    Number(Boolean(value.search)) +
    Number(value.trackerId !== ALL) +
    Number(value.status !== ALL) +
    Number(value.assignee !== ALL) +
    Number((value.priority ?? ALL) !== ALL) +
    Number((value.sortBy ?? "priority") !== "priority" || (value.sortOrder ?? "desc") !== "desc") +
    Number(Boolean(value.dueFrom || value.dueTo));
  const trackerOptions = [
    { value: ALL, label: t("issues.allTrackers") },
    ...(trackerState?.items ?? []).map((tracker) => ({
      value: tracker.id,
      label: tracker.name + (tracker.isActive ? "" : t("issues.disabled")),
      icon: <TrackerIcon tracker={tracker} />,
    })),
  ];
  const assigneeOptions = [
    { value: ALL, label: t("issues.allAssignees") },
    ...assignees.map((login) => ({ value: login, label: login })),
  ];
  const sortOptions = [
    {
      value: "priority-desc",
      label: t("issues.sortPriorityDesc"),
      sortBy: "priority" as const,
      sortOrder: "desc" as const,
    },
    {
      value: "priority-asc",
      label: t("issues.sortPriorityAsc"),
      sortBy: "priority" as const,
      sortOrder: "asc" as const,
    },
    {
      value: "createdAt-desc",
      label: t("issues.sortNewest"),
      sortBy: "createdAt" as const,
      sortOrder: "desc" as const,
    },
    {
      value: "createdAt-asc",
      label: t("issues.sortOldest"),
      sortBy: "createdAt" as const,
      sortOrder: "asc" as const,
    },
    {
      value: "updatedAt-desc",
      label: t("issues.sortUpdated"),
      sortBy: "updatedAt" as const,
      sortOrder: "desc" as const,
    },
  ];

  return (
    <div className="flex items-center gap-2">
      <Popover>
        <PopoverTrigger asChild>
          <Button
            variant="secondary"
            size="sm"
            className="relative h-10 w-10 rounded-xl p-0"
            title={t("issues.filters")}
            aria-label={t("issues.openFilters")}
          >
            <Filter className="h-5 w-5" />
            {activeFilterCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] text-primary-foreground">
                {activeFilterCount}
              </span>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent
          padding="none"
          align="end"
          sideOffset={6}
          collisionPadding={8}
          className="max-h-[var(--radix-popover-content-available-height)] overflow-y-auto"
        >
          <div className="w-72 max-w-[calc(100vw-2rem)] p-2.5">
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="px-1 text-sm font-medium">{t("issues.filters")}</h3>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs"
                disabled={!activeFilterCount}
                onClick={onReset}
              >
                {t("issues.clearFilters")}
              </Button>
            </div>
            <div className="flex flex-col gap-2.5 pt-2.5 [&_label]:text-xs [&_label]:font-normal [&_label]:text-muted-foreground">
              <Input
                className="h-9! px-2! text-xs!"
                aria-label={t("issues.searchIssues")}
                placeholder={t("issues.searchCodeTitleDescriptionOrNumber")}
                value={value.search}
                onChange={(event) => onChange({ ...value, search: event.target.value })}
              />
              <Select
                appearance="subtle"
                label={t("common.status")}
                aria-label={t("issues.filterByStatus")}
                value={value.status}
                options={[
                  { value: ALL, label: t("issues.allStatuses") },
                  ...BOARD_COLUMNS.map((column) => ({
                    value: column.status,
                    label: column.title,
                    icon: (
                      <span
                        aria-hidden="true"
                        className={`size-2 shrink-0 rounded-full ${STATUS_STYLES[column.status].dot}`}
                      />
                    ),
                  })),
                ]}
                onChange={(nextValue) =>
                  onChange({
                    ...value,
                    status:
                      BOARD_COLUMNS.find((column) => column.status === nextValue)?.status ?? ALL,
                  })
                }
              />
              <Select
                appearance="subtle"
                label="Tracker"
                aria-label={t("issues.filterByTracker")}
                options={trackerOptions}
                value={value.trackerId}
                onChange={(nextValue) => onChange({ ...value, trackerId: nextValue })}
              />
              <Select
                appearance="subtle"
                label={t("issues.priority")}
                value={value.priority ?? ALL}
                options={[
                  { value: ALL, label: t("issues.allPriorities") },
                  ...ISSUE_PRIORITIES.map((priority) => ({
                    value: priority,
                    label: t(`issues.priority_${priority}`),
                    icon: <PriorityIcon priority={priority} />,
                  })),
                ]}
                onChange={(next) =>
                  onChange({
                    ...value,
                    priority: ISSUE_PRIORITIES.find((priority) => priority === next) ?? ALL,
                  })
                }
              />
              <Select
                appearance="subtle"
                label={t("issues.sortBy")}
                value={`${value.sortBy ?? "priority"}-${value.sortOrder ?? "desc"}`}
                options={sortOptions}
                onChange={(next) => {
                  const option = sortOptions.find((item) => item.value === next);
                  if (option)
                    onChange({ ...value, sortBy: option.sortBy, sortOrder: option.sortOrder });
                }}
              />
              {trackerState?.error && (
                <p role="alert" className="text-xs text-destructive">
                  {t(trackerState.error)}
                </p>
              )}
              <Select
                appearance="subtle"
                label={t("issues.assignee")}
                aria-label={t("issues.filterByAssignee")}
                options={assigneeOptions}
                value={value.assignee}
                onChange={(nextValue) => onChange({ ...value, assignee: nextValue })}
              />
              <div className="border-t pt-2.5 [&>button]:h-9! [&>button]:w-full [&>button]:justify-start [&>button]:text-xs">
                <DateRangePicker
                  startDate={value.dueFrom}
                  endDate={value.dueTo}
                  onChange={({ startDate, endDate }) =>
                    onChange({ ...value, dueFrom: startDate, dueTo: endDate })
                  }
                />
              </div>
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
