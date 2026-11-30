export interface NotificationPreferences {
  assignment: boolean;
  mention: boolean;
  status: boolean;
  deadline: boolean;
  emailAssignment: boolean;
  emailMention: boolean;
  emailStatus: boolean;
  emailDeadline: boolean;
  retentionDays: 7 | 14 | 30 | 90 | null;
}
