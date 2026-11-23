import type { IssueStatus } from "@/types";
export const BOARD_COLUMNS: ReadonlyArray<{ status: IssueStatus; title: string }> = [
  { status: "todo", title: "common.toDo" },
  { status: "in_progress", title: "common.inProgress" },
  { status: "done", title: "common.done" },
  { status: "verified", title: "common.verified" },
  { status: "closed", title: "common.closed" },
  { status: "reopen", title: "common.reopened" },
  { status: "rejected", title: "common.rejected" },
  { status: "paused", title: "common.onHold" },
  { status: "canceled", title: "common.cancelled" },
];
export const STATUS_TITLES: Record<IssueStatus, string> = {
  todo: "common.toDo",
  in_progress: "common.inProgress",
  done: "common.done",
  verified: "common.verified",
  closed: "common.closed",
  reopen: "common.reopened",
  rejected: "common.rejected",
  paused: "common.onHold",
  canceled: "common.cancelled",
};
