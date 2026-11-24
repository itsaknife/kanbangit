import type { MentionNotification } from "@/types/collaboration.types";
import { ROUTES } from "@/constants/routes";
import { STATUS_TITLES } from "@/constants/board";
import type { IssueStatus } from "@/types";
export function notificationHref(item: MentionNotification): string {
  if (item.type === "PROJECT_MEMBER" || !item.issueId) return ROUTES.board(item.repositoryId);
  return (
    ROUTES.issueDetail(item.repositoryId, item.issueId) +
    (item.commentId ? `#comment-${item.commentId}` : "")
  );
}
export function notificationTitle(item: MentionNotification): string {
  if (item.title) return item.title;
  return notificationCategory(item);
}
export function notificationCategory(item: MentionNotification): string {
  const labels = {
    MENTION: "notifications.youWereMentioned",
    ASSIGNMENT: "notifications.workWasAssignedToYou",
    STATUS: "notifications.issueStatusChanged",
    DEADLINE: "notifications.dueDateReminder",
    PROJECT_MEMBER: "notifications.youWereAddedToAProject",
  };
  return labels[item.type ?? "MENTION"];
}

/** Compatibility with stored server-generated Vietnamese templates, not user content translation. */
export function notificationMessage(
  item: MentionNotification,
  t: (key: string, values?: Record<string, string>) => string,
): string {
  const code = item.issue?.issueCode;
  const raw = item.message ?? "";
  const prefix = code ? `${code}: ` : "";
  const message = prefix && raw.startsWith(prefix) ? raw.slice(prefix.length) : raw;
  if (item.type === "DEADLINE") {
    const keys: Record<string, string> = {
      "Đã quá hạn.": "notifications.overdue",
      "Đến hạn hôm nay.": "notifications.dueToday",
      "Đến hạn vào ngày mai.": "notifications.dueTomorrow",
    };
    if (Object.hasOwn(keys, message)) return t(keys[message]);
  }
  if (item.type === "ASSIGNMENT") {
    if (message === "Người được giao việc đã thay đổi.")
      return t("notifications.assignmentChanged");
    if (message === "Người được giao việc đã thay đổi (chưa phân công).")
      return t("notifications.assignmentCleared");
  }
  if (item.type === "STATUS") {
    const statuses: Record<string, IssueStatus> = {
      "Cần làm": "todo",
      "Đang thực hiện": "in_progress",
      "Hoàn thành": "done",
      "Đã xác minh": "verified",
      "Đã đóng": "closed",
      "Mở lại": "reopen",
      "Từ chối": "rejected",
      "Tạm dừng": "paused",
      "Đã hủy": "canceled",
    };
    const match = /^Trạng thái thay đổi từ (.+) sang (.+)\.$/.exec(message);
    if (match && Object.hasOwn(statuses, match[1]) && Object.hasOwn(statuses, match[2]))
      return t("notifications.statusChangedFromTo", {
        from: t(STATUS_TITLES[statuses[match[1]]]),
        to: t(STATUS_TITLES[statuses[match[2]]]),
      });
  }
  if ((item.type ?? "MENTION") === "MENTION" && code) {
    const marker = ` đã nhắc đến bạn trong bình luận của ${code}: `;
    const index = raw.indexOf(marker);
    if (index > 0 && raw.endsWith("."))
      return t("notifications.mentionedBy", { name: raw.slice(0, index) });
  }
  if (
    item.type === "PROJECT_MEMBER" &&
    message.startsWith("Bạn đã được thêm vào Project ") &&
    message.endsWith(".")
  )
    return t("notifications.addedToProject", {
      project: message.slice("Bạn đã được thêm vào Project ".length, -1),
    });
  return message;
}
