"use client";
import { create } from "zustand";
import { dashboardService } from "@/services/dashboard.service";
import type { DashboardQuery, DashboardStats } from "@/types/dashboard.types";
import { getErrorMessage } from "@/utils";
export const dashboardKey = (id: string, query: DashboardQuery) =>
  JSON.stringify([id, Object.entries(query).sort(([a], [b]) => a.localeCompare(b))]);
interface Entry {
  data?: DashboardStats;
  loading: boolean;
  error: string | null;
}
interface Store {
  entries: Record<string, Entry>;
  load: (id: string, query: DashboardQuery) => Promise<void>;
}
export const useDashboardStore = create<Store>((set) => {
  const versions = new Map<string, number>();
  return {
    entries: {},
    load: async (id, query) => {
      const key = dashboardKey(id, query),
        version = (versions.get(key) ?? 0) + 1;
      versions.set(key, version);
      set((s) => ({
        entries: { ...s.entries, [key]: { ...s.entries[key], loading: true, error: null } },
      }));
      try {
        const data = await dashboardService.getStats(id, query);
        if (versions.get(key) === version)
          set((s) => ({ entries: { ...s.entries, [key]: { data, loading: false, error: null } } }));
      } catch (error) {
        if (versions.get(key) === version)
          set((s) => ({
            entries: { ...s.entries, [key]: { loading: false, error: getErrorMessage(error) } },
          }));
      }
    },
  };
});
