"use client";
import { Tooltip } from "@/components/ui/Tooltip";
import { WeeklySummaryPanel } from "@/components/ai";
import { Button, ErrorMessage, Select, Spinner } from "@/components/ui";
import { useDashboard, useRepoId } from "@/hooks";
import { useLanguage, useTranslation } from "@/providers/LanguageProvider";
import { STATUS_TITLES } from "@/constants";
import { formatDuration } from "@/utils/worklog";
import { DASHBOARD_COLORS } from "@/utils/dashboard";
import { DashboardFilters } from "./DashboardFilters";
import { MemberWorkloadChart } from "./MemberWorkloadChart";
import { DashboardIssueList } from "./DashboardIssueList";
import { ProgressChart, TimeChart } from "./DashboardCharts";
import type { ReactNode } from "react";
function Section({
  title,
  actions,
  children,
}: {
  title: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-4 border-b pb-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold">{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}
export function DashboardOverview() {
  const id = useRepoId(),
    t = useTranslation(),
    { language } = useLanguage();
  const { stats, loading, error, reload, query, setQuery } = useDashboard(id);
  if (!stats && loading) return <Spinner />;
  if (error || !stats)
    return (
      <div className="space-y-3">
        <ErrorMessage message={error ?? t("common.somethingWentWrong")} onRetry={reload} />
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setQuery({ period: "all", progressPeriod: "month", groupBy: "day" })}
        >
          {t("dashboard.resetFilters")}
        </Button>
      </div>
    );
  const owner = stats.role === "OWNER";
  const statuses = stats.role === "OWNER" ? stats.trackers.statuses : stats.statuses;
  const bars = (
    rows: { id: string; name: string; count: number; percentage: number; color: string }[],
  ) => (
    <div className="space-y-3">
      {rows.map((row) => (
        <div key={row.id} className="grid grid-cols-[8rem_1fr_5rem] items-center gap-3 text-xs">
          <Tooltip content={row.name}>
            <span className="truncate">{row.name}</span>
          </Tooltip>
          <div className="h-3 rounded bg-muted/40">
            <div
              className="h-full rounded"
              style={{ width: `${row.percentage}%`, backgroundColor: row.color }}
            />
          </div>
          <span className="text-right tabular-nums">
            {row.count} · {row.percentage.toFixed(1)}%
          </span>
        </div>
      ))}
    </div>
  );
  return (
    <div className="space-y-7">
      <header className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">
          {t(owner ? "dashboard.title" : "dashboard.myDashboard")}
        </h1>
        <Button variant="secondary" size="sm" loading={loading} onClick={reload}>
          {t("sync.refresh")}
        </Button>
      </header>
      {!owner && stats.role === "MEMBER" && (
        <Section title={t("dashboard.myIssues")}>
          <DashboardIssueList issues={stats.myIssues} />
        </Section>
      )}
      {!owner && (
        <Section title={t("dashboard.myStatus")}>
          {bars(
            statuses.map((s) => ({
              id: s.status,
              name: t(STATUS_TITLES[s.status]),
              count: s.count,
              percentage: s.percentage,
              color: DASHBOARD_COLORS[s.status],
            })),
          )}
        </Section>
      )}
      <Section
        title={t(owner ? "dashboard.progress" : "dashboard.myProgress")}
        actions={
          <div className="flex flex-wrap items-end gap-2">
            <DashboardFilters
              period={query.progressPeriod ?? "month"}
              from={query.progressFrom}
              to={query.progressTo}
              onChange={(progressPeriod, progressFrom, progressTo) =>
                setQuery({ ...query, progressPeriod, progressFrom, progressTo })
              }
            />
            <div className="w-28">
              <Select
                aria-label={t("dashboard.groupBy")}
                value={query.groupBy}
                className="h-10 text-xs"
                onChange={(groupBy) => setQuery({ ...query, groupBy })}
                options={["day", "week", "month"].map((value) => ({
                  value,
                  label: t(`dashboard.group_${value}`),
                }))}
              />
            </div>
          </div>
        }
      >
        <p className="text-2xl font-semibold tabular-nums">
          {stats.progress.percentage.toFixed(1)}%{" "}
          <span className="ml-2 text-sm font-normal text-muted-foreground">
            {stats.progress.completed}/{stats.progress.total} {t("dashboard.doneClosed")}
          </span>
        </p>
        <ProgressChart data={stats.progress.series} />
        {stats.progress.historyIncomplete && (
          <p className="text-xs text-muted-foreground">{t("dashboard.incompleteHistory")}</p>
        )}
      </Section>
      {stats.role === "OWNER" && (
        <Section title={t("dashboard.workload")}>
          <MemberWorkloadChart data={stats.workload} unassigned={stats.unassigned} />
        </Section>
      )}
      <Section
        title={t(owner ? "dashboard.time" : "dashboard.myTime")}
        actions={
          <DashboardFilters
            period={query.period ?? "all"}
            from={query.from}
            to={query.to}
            onChange={(period, from, to) => setQuery({ ...query, period, from, to })}
          />
        }
      >
        <p className="text-2xl font-semibold">
          {formatDuration(stats.time.totalMinutes, language)}
        </p>
        {stats.time.daily.length ? (
          <TimeChart data={stats.time.daily} />
        ) : (
          <p className="py-6 text-sm text-muted-foreground">{t("dashboard.noTime")}</p>
        )}
      </Section>
      <Section title={t(owner ? "dashboard.deadlines" : "dashboard.myDeadlines")}>
        <div className="grid gap-6 lg:grid-cols-2">
          <div>
            <h3 className="text-xs font-medium text-muted-foreground">{t("dashboard.upcoming")}</h3>
            <DashboardIssueList issues={stats.deadlines.upcoming} />
          </div>
          <div>
            <h3 className="text-xs font-medium text-destructive">{t("dashboard.overdue")}</h3>
            <DashboardIssueList issues={stats.deadlines.overdue} />
          </div>
        </div>
      </Section>
      {stats.role === "OWNER" && (
        <>
          <Section title={t("dashboard.trackerAnalytics")}>
            <div className="grid grid-cols-2 gap-4 pb-3 sm:grid-cols-5">
              {Object.entries(stats.trackers.counters).map(([key, value]) => (
                <div key={key}>
                  <p className="text-xs text-muted-foreground">{t(`dashboard.${key}`)}</p>
                  <p className="mt-1 text-xl font-semibold">{value}</p>
                </div>
              ))}
            </div>
            <div className="grid gap-8 lg:grid-cols-2">
              <div className="space-y-4">
                <h3 className="text-xs text-muted-foreground">{t("dashboard.byTracker")}</h3>
                {bars(stats.trackers.byTracker)}
              </div>
              <div className="space-y-4">
                <h3 className="text-xs text-muted-foreground">{t("dashboard.byStatus")}</h3>
                {bars(
                  stats.trackers.statuses.map((s) => ({
                    id: s.status,
                    name: t(STATUS_TITLES[s.status]),
                    ...s,
                    color: DASHBOARD_COLORS[s.status],
                  })),
                )}
              </div>
            </div>
          </Section>
          <WeeklySummaryPanel />
        </>
      )}
    </div>
  );
}
