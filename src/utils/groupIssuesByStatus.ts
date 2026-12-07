import type { Issue, IssueStatus } from "@/types";

export type IssuesByStatus = Record<IssueStatus, Issue[]>;

/** Group without overriding the shared filter/sort order. */
export function groupIssuesByStatus(issues: Issue[]): IssuesByStatus {
  const groups: IssuesByStatus = {
    todo: [],
    in_progress: [],
    done: [],
    verified: [],
    closed: [],
    reopen: [],
    rejected: [],
    paused: [],
    canceled: [],
  };

  for (const issue of issues) {
    groups[issue.status].push(issue);
  }

  return groups;
}
