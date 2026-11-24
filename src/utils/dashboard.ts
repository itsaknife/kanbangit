import type { IssueStatus, MemberWorkload } from "@/types";
export const DASHBOARD_COLORS: Record<IssueStatus, string> = {
  todo: "#f59e0b",
  in_progress: "#3b82f6",
  done: "#10b981",
  verified: "#14b8a6",
  closed: "#64748b",
  reopen: "#8b5cf6",
  rejected: "#ef4444",
  paused: "#f97316",
  canceled: "#a1a1aa",
};
export const workloadSegments = (row: MemberWorkload) =>
  row.statuses.map((item) => ({
    ...item,
    width: row.total ? (item.count / row.total) * 100 : 0,
    color: DASHBOARD_COLORS[item.status],
  }));
