const prefix = "kanbangit:assistant-request:";
export interface RecoveryMarker {
  requestId: string;
  startedAt: number;
}
const key = (user: string, project: string) =>
  `${prefix}${encodeURIComponent(user)}:${encodeURIComponent(project)}`;
export function readAssistantRequest(
  user: string | undefined,
  project: string,
): RecoveryMarker | undefined {
  if (!user || typeof window === "undefined") return;
  try {
    const value = JSON.parse(window.sessionStorage.getItem(key(user, project)) ?? "null");
    if (
      value &&
      typeof value.requestId === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.requestId) &&
      Number.isFinite(value.startedAt)
    )
      return value;
  } catch {
    /* Storage may be unavailable; in-memory recovery still works. */
  }
}
export function writeAssistantRequest(
  user: string | undefined,
  project: string,
  marker?: RecoveryMarker,
) {
  if (!user || typeof window === "undefined") return;
  try {
    if (marker)
      window.sessionStorage.setItem(
        key(user, project),
        JSON.stringify({ requestId: marker.requestId, startedAt: marker.startedAt }),
      );
    else window.sessionStorage.removeItem(key(user, project));
  } catch {
    /* Storage is optional. */
  }
}
export function clearAssistantRequests(user?: string) {
  if (typeof window === "undefined") return;
  try {
    const scope = user ? `${prefix}${encodeURIComponent(user)}:` : prefix;
    for (const k of Object.keys(window.sessionStorage))
      if (k.startsWith(scope)) window.sessionStorage.removeItem(k);
  } catch {
    /* Storage is optional. */
  }
}
