"use client";
import { useCallback, useEffect, useState } from "react";
import { useDashboardStore, dashboardKey } from "@/stores/dashboard.store";
import type { DashboardQuery } from "@/types/dashboard.types";
import { SOCKET_EVENTS } from "@/constants";
import { useRepoRoom } from "./useRepoRoom";
import { useSocketEvent } from "./useSocketEvent";
import { useCollaborationRefresh } from "./useCollaborationRefresh";
export function useDashboard(repoId: string) {
  const [query, setQuery] = useState<DashboardQuery>({
    period: "all",
    progressPeriod: "month",
    groupBy: "day",
  });
  const key = dashboardKey(repoId, query);
  const entry = useDashboardStore((s) => s.entries[key]);
  const load = useDashboardStore((s) => s.load);
  const reload = useCallback(() => {
    void load(repoId, query);
  }, [load, repoId, query]);
  useEffect(reload, [reload]);
  useRepoRoom(repoId);
  useCollaborationRefresh(repoId, reload);
  useSocketEvent<{ repoId: string }>(SOCKET_EVENTS.issueCreated, (e) => {
    if (e.repoId === repoId) reload();
  });
  useSocketEvent<{ repoId: string }>(SOCKET_EVENTS.issueDeleted, (e) => {
    if (e.repoId === repoId) reload();
  });
  return {
    stats: entry?.data,
    loading: entry?.loading ?? true,
    error: entry?.error,
    reload,
    query,
    setQuery,
  };
}
