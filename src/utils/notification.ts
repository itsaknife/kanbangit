import type { MentionNotification } from "@/types/collaboration.types";
import { ROUTES } from "@/constants/routes";
export function notificationHref(item: MentionNotification): string {
  if (item.type === "PROJECT_MEMBER" || !item.issueId) return ROUTES.board(item.repositoryId);
  return (
    ROUTES.issueDetail(item.repositoryId, item.issueId) +
    (item.commentId ? `#comment-${item.commentId}` : "")
  );
}
export function notificationTitle(item: MentionNotification): string {
  if (item.title) return item.title;
  const labels = {
    MENTION: "notifications.youWereMentioned",
    ASSIGNMENT: "notifications.workWasAssignedToYou",
    STATUS: "notifications.issueStatusChanged",
    DEADLINE: "notifications.dueDateReminder",
    PROJECT_MEMBER: "notifications.youWereAddedToAProject",
  };
  return labels[item.type ?? "MENTION"];
}
