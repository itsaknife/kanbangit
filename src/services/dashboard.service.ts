import type { DashboardStats, DashboardQuery, LoggedTimeByMember } from "@/types";
import { http } from "./http";

export const dashboardService = {
  /** Thống kê của một tuần. `weekStart` là ngày thứ Hai (yyyy-MM-dd), bỏ trống = tuần này. */
  getStats: (repoId: string, query: DashboardQuery = {}) =>
    http.get<DashboardStats>(`/projects/${repoId}/dashboard`, query),
  getLoggedTimeByMember: (repoId: string, query: DashboardQuery = {}) =>
    http.get<LoggedTimeByMember>(`/projects/${repoId}/dashboard/logged-time-by-member`, query),
};
