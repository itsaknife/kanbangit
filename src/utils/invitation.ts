import type { InvitationStatus, ProjectInvitation } from "@/types/invitation.types";
export function invitationStatus(
  invitation: Pick<ProjectInvitation, "status" | "expiresAt">,
  now: number,
): InvitationStatus {
  return invitation.status === "PENDING" && Date.parse(invitation.expiresAt) <= now
    ? "EXPIRED"
    : invitation.status;
}
