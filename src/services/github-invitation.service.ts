import { http } from "./http";
import type { GithubInvitation, GithubInviteResult } from "@/types/github-invitation.types";
const path = (id: string) => `/projects/${id}/github-invitations`;
export const githubInvitationService = {
  list: (id: string) => http.get<GithubInvitation[]>(path(id)),
  invite: (id: string, username: string) => http.post<GithubInviteResult>(path(id), { username }),
  cancel: (id: string, invitationId: number) =>
    http.delete<{ id: number }>(`${path(id)}/${invitationId}`),
};
