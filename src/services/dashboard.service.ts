import type { DashboardStats, DashboardQuery } from "@/types";
import { http } from "./http";

export const dashboardService = {
  /** Thống kê của một tuần. `weekStart` là ngày thứ Hai (yyyy-MM-dd), bỏ trống = tuần này. */
  getStats: (repoId: string, query: DashboardQuery = {}) =>
    http.get<DashboardStats>(`/projects/${repoId}/dashboard`, query),
};
