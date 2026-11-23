import type { RepositoryMember } from "@/types/repository.types";
import type { ProjectInvitation } from "@/types/invitation.types";
import { invitationStatus } from "./invitation";
import type { GithubInvitation } from "@/types/github-invitation.types";

export function filterGithubInvitations(
  invitations: GithubInvitation[],
  search: string,
  role: string,
  status: string,
) {
  if (role === "OWNER" || status === "INACTIVE") return [];
  const query = search.trim().toLowerCase();
  return invitations.filter(
    (invitation) => !query || invitation.login?.toLowerCase().includes(query),
  );
}
export function filterPendingInvitations(
  invitations: ProjectInvitation[],
  search: string,
  role: string,
  status: string,
  now: number,
) {
  if (role === "OWNER" || status === "INACTIVE") return [];
  const query = search.trim().toLowerCase();
  return invitations.filter(
    (invitation) =>
      invitationStatus(invitation, now) === "PENDING" &&
      invitation.email.toLowerCase().includes(query),
  );
}
export function filterMembers(
  members: RepositoryMember[],
  search: string,
  role: string,
  status: string,
) {
  if (status === "INVITED") return [];
  const query = search.trim().toLocaleLowerCase("vi");
  return members.filter(
    (member) =>
      (role === "ALL" || member.role === role) &&
      (status === "ALL" || (status === "ACTIVE") === member.isActive) &&
      (!query ||
        [member.displayName, member.login, member.email].some((value) =>
          value?.toLocaleLowerCase("vi").includes(query),
        )),
  );
}
