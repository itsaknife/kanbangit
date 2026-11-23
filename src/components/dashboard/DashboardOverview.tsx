"use client";
import { useTranslation } from "@/providers/LanguageProvider";

import { WeeklySummaryPanel } from "@/components/ai";
import { Button, ErrorMessage, Spinner } from "@/components/ui";
import { useDashboard, useRepoId } from "@/hooks";
import { formatDateRange, getErrorMessage } from "@/utils";
import { MemberWorkloadChart } from "./MemberWorkloadChart";
import { StatCard } from "./StatCard";
import { WeeklyClosedChart } from "./WeeklyClosedChart";
import { DateRangePicker } from "./DateRangePicker";

export function DashboardOverview() {
  const t = useTranslation();
  const repoId = useRepoId();
  const { stats, loading, error, reload, goPrevWeek, goNextWeek, goCurrentWeek, selectWeek } =
    useDashboard(repoId);

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner />
      </div>
    );
  }
  if (error || !stats) {
    return <ErrorMessage message={getErrorMessage(error)} onRetry={reload} />;
  }

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">
          {t("common.week")} {formatDateRange(stats.weekStart, stats.weekEnd)}
        </h2>
        <div className="flex flex-wrap items-end justify-end gap-2">
          <DateRangePicker
            startDate={stats.weekStart}
            endDate={stats.weekEnd}
            onChange={({ startDate }) => selectWeek(startDate)}
          />
          <Button variant="secondary" size="sm" onClick={goPrevWeek}>
            {t("dashboard.previousWeek")}
          </Button>
          <Button variant="secondary" size="sm" onClick={goCurrentWeek}>
            {t("common.thisWeek")}
          </Button>
          <Button variant="secondary" size="sm" onClick={goNextWeek}>
            {t("dashboard.nextWeek")}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        <StatCard label={t("dashboard.totalIssues")} value={stats.totalIssues} />
        <StatCard label={t("common.toDo")} value={stats.todo} />
        <StatCard label={t("common.inProgress")} value={stats.inProgress} />
        <StatCard label={t("common.done")} value={stats.done} />
        <StatCard label={t("dashboard.closedThisWeek")} value={stats.closedThisWeek} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <WeeklyClosedChart data={stats.dailyClosed} />
        <MemberWorkloadChart data={stats.members} />
      </div>

      <WeeklySummaryPanel />
    </section>
  );
}
