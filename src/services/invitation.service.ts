import { http } from "./http";
import type { ProjectInvitation, SearchUser } from "@/types/invitation.types";
const path = (id: string) => `/projects/${id}/invitations`;
export const invitationService = {
  searchUsers: (projectId: string, q: string) =>
    http.get<SearchUser[]>("/users/search", { projectId, q }),
  addMember: (id: string, userId: string) =>
    http.post<unknown>(`/projects/${id}/members`, { userId }),
  removeMember: (id: string, memberId: string) =>
    http.delete<unknown>(`/projects/${id}/members/${memberId}`),
  leave: (id: string) => http.delete<unknown>(`/projects/${id}/members/me`),
  list: (id: string) => http.get<ProjectInvitation[]>(path(id)),
  create: (id: string, email: string) => http.post<unknown>(path(id), { email }),
  revoke: (id: string, invitationId: string) => http.delete<unknown>(`${path(id)}/${invitationId}`),
  resend: (id: string, invitationId: string) =>
    http.post<unknown>(`${path(id)}/${invitationId}/resend`),
  accept: (id: string, invitationId: string, token: string) =>
    http.post<unknown>(`${path(id)}/${invitationId}/accept`, { token }),
};
