import { ProjectSettings } from "@/components/repositories/ProjectSettings";
export const instant = false;
export default function NotificationSettingsPage() {
  return <ProjectSettings notificationsOnly />;
}
