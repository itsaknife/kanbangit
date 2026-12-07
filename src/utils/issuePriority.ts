import type { Issue, IssuePriority, IssueFilters } from "@/types/issue.types";
export const ISSUE_PRIORITIES = ["immediate", "urgent", "high", "normal", "low"] as const;
const rank: Record<IssuePriority, number> = { low: 0, normal: 1, high: 2, urgent: 3, immediate: 4 };
export const priorityOf = (issue: Pick<Issue, "priority">): IssuePriority =>
  issue.priority ?? "normal";
export function compareIssues(
  a: Issue,
  b: Issue,
  filters: Pick<IssueFilters, "sortBy" | "sortOrder"> = {},
) {
  const field = filters.sortBy ?? "priority";
  const direction = filters.sortOrder === "asc" ? 1 : -1;
  const first =
    field === "priority"
      ? rank[priorityOf(a)] - rank[priorityOf(b)]
      : (a[field] ?? "").localeCompare(b[field] ?? "");
  return (
    first * direction ||
    (b.createdAt ?? "").localeCompare(a.createdAt ?? "") ||
    a.id.localeCompare(b.id)
  );
}
