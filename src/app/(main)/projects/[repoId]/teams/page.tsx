import { TeamManagement } from "@/components/teams/TeamManagement";
import { RepositoryMembers } from "@/components/repositories/RepositoryMembers";

export const instant = false;

export default function Page() {
  return (
    <div className="space-y-10">
      <RepositoryMembers />
      <TeamManagement />
    </div>
  );
}
