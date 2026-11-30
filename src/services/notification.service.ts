import { http } from "./http";
import type { MentionNotification } from "@/types/collaboration.types";
export const notificationService = {
  counts: () => http.get<Record<string, number>>("/notifications/counts"),
  list: (projectId?: string) =>
    http.get<{ data: MentionNotification[]; unreadCount: number }>(
      "/notifications",
      projectId ? { projectId } : undefined,
    ),
  read: (id: string) => http.patch(`/notifications/${id}/read`),
  readAll: (projectId?: string) =>
    http.post(
      projectId
        ? `/notifications/read-all?projectId=${encodeURIComponent(projectId)}`
        : "/notifications/read-all",
    ),
  remove: (id: string) => http.delete(`/notifications/${id}`),
  removeMany: (ids?: string[], projectId?: string) =>
    http.delete("/notifications", {
      ...(ids === undefined ? { scope: "ALL" } : { scope: "SELECTED", ids }),
      ...(projectId ? { projectId } : {}),
    }),
};
