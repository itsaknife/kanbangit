import { http } from "./http";
import type { Team, TeamPayload } from "@/types/team.types";
const path = (id: string) => `/projects/${id}/teams`;
export const teamService = {
  list: (id: string) => http.get<Team[]>(path(id)),
  create: (id: string, payload: TeamPayload) => http.post<Team>(path(id), payload),
  update: (id: string, teamId: string, payload: TeamPayload) =>
    http.patch<Team>(`${path(id)}/${teamId}`, payload),
  remove: (id: string, teamId: string) => http.delete<unknown>(`${path(id)}/${teamId}`),
  setMembers: (id: string, teamId: string, memberIds: string[]) =>
    http.put<unknown>(`${path(id)}/${teamId}/members`, { memberIds }),
};
