const KEY = "kanbangit.pendingInvitation";
const uuid = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;
const tokenPattern = /^[0-9a-f]{64}$/;
export interface PendingInvitation {
  projectId: string;
  invitationId: string;
  token: string;
  savedAt: number;
}
export function invitationRoute(projectId: string, invitationId: string) {
  if (!uuid.test(projectId) || !uuid.test(invitationId)) return null;
  return `/invitations/${projectId}/${invitationId}`;
}
export function readPendingInvitation(): PendingInvitation | null {
  const raw = sessionStorage.getItem(KEY);
  if (!raw) return null;
  const value: unknown = JSON.parse(raw);
  if (!value || typeof value !== "object") return null;
  const p = value as Partial<PendingInvitation>;
  if (
    typeof p.projectId !== "string" ||
    typeof p.invitationId !== "string" ||
    !invitationRoute(p.projectId, p.invitationId) ||
    typeof p.token !== "string" ||
    !tokenPattern.test(p.token) ||
    typeof p.savedAt !== "number" ||
    !Number.isFinite(p.savedAt) ||
    Date.now() - p.savedAt > 86400000 ||
    p.savedAt > Date.now()
  )
    return null;
  return p as PendingInvitation;
}
export function savePendingInvitation(
  projectId: string,
  invitationId: string,
  token: string,
): PendingInvitation {
  if (!invitationRoute(projectId, invitationId) || !tokenPattern.test(token))
    throw new Error("common.invalidInvitationLink");
  const value = { projectId, invitationId, token, savedAt: Date.now() };
  sessionStorage.setItem(KEY, JSON.stringify(value));
  return value;
}
export function clearPendingInvitation() {
  sessionStorage.removeItem(KEY);
}
