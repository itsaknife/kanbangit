"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { DashboardFilters } from "./DashboardFilters";
import { Button, ErrorMessage, Spinner } from "@/components/ui";
import { useRepoId } from "@/hooks";
import { useLanguage, useTranslation } from "@/providers/LanguageProvider";
import { dashboardKey, useDashboardStore } from "@/stores/dashboard.store";
import type { DashboardQuery } from "@/types/dashboard.types";
import { formatDuration } from "@/utils/worklog";

export function LoggedTimeByMember() {
  const repoId = useRepoId();
  const t = useTranslation();
  const { language } = useLanguage();
  const [query, setQuery] = useState<DashboardQuery>({ period: "all" });
  const key = useMemo(() => dashboardKey(repoId, query), [repoId, query]);
  const entry = useDashboardStore((state) => state.memberTimeEntries[key]);
  const load = useDashboardStore((state) => state.loadLoggedTimeByMember);
  const reload = useCallback(() => void load(repoId, query), [load, query, repoId]);

  useEffect(reload, [reload]);

  return (
    <section className="space-y-4 border-b pb-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold">{t("dashboard.loggedTimeByMember")}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <DashboardFilters
            period={query.period ?? "all"}
            from={query.from}
            to={query.to}
            onChange={(period, from, to) => setQuery({ period, from, to })}
          />
          <Button variant="secondary" size="sm" loading={entry?.loading ?? true} onClick={reload}>
            {t("sync.refresh")}
          </Button>
        </div>
      </div>

      {entry?.error ? (
        <ErrorMessage message={entry.error} onRetry={reload} />
      ) : entry?.loading && !entry.data ? (
        <Spinner />
      ) : !entry?.data?.members.length ? (
        <p className="py-5 text-sm text-muted-foreground">{t("dashboard.noProjectMembers")}</p>
      ) : (
        <div className="max-h-96 space-y-3 overflow-y-auto pr-1">
          {entry.data.members.map((member) => {
            const maximum = Math.max(1, ...entry.data!.members.map((item) => item.totalMinutes));
            const duration = formatDuration(member.totalMinutes, language);
            return (
              <div
                key={member.id}
                className="grid grid-cols-[minmax(7rem,12rem)_1fr_minmax(5rem,auto)] items-center gap-3 text-xs"
              >
                <span className="truncate" title={member.name}>
                  {member.name}
                </span>
                <div
                  className="h-3 overflow-hidden rounded bg-muted/40"
                  role="img"
                  aria-label={`${member.name}: ${duration}`}
                >
                  <div
                    className="h-full rounded bg-emerald-500 transition-[width]"
                    style={{ width: `${(member.totalMinutes / maximum) * 100}%` }}
                  />
                </div>
                <span className="text-right font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
                  {duration}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
