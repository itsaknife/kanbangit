import { http } from "./http";
import type { NotificationPreferences } from "@/types/notification.types";
const path = (id: string) => `/projects/${id}/notification-preferences`;
const pick = (value: NotificationPreferences): NotificationPreferences => ({
  assignment: value.assignment,
  mention: value.mention,
  status: value.status,
  deadline: value.deadline,
  emailAssignment: value.emailAssignment,
  emailMention: value.emailMention,
  emailStatus: value.emailStatus,
  emailDeadline: value.emailDeadline,
  retentionDays: value.retentionDays ?? null,
});
export const notificationPreferencesService = {
  get: async (id: string) => pick(await http.get<NotificationPreferences>(path(id))),
  update: (id: string, payload: NotificationPreferences) =>
    http.patch<NotificationPreferences>(path(id), pick(payload)).then(pick),
};
