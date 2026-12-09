import { http } from "./http";
import type {
  AssistantHistorySettings,
  AssistantRetentionDays,
} from "@/types/assistant-history.types";
export interface AssistantReply {
  sessionId: string;
  text: string;
  action?: {
    id: string;
    tool: string;
    payload: Record<string, unknown>;
    preview?: { field: string; value: unknown; before?: unknown }[];
    before: Record<string, unknown> | null;
  };
}
export interface Conversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}
export interface AssistantRecovery {
  state:
    | "NOT_FOUND"
    | "PROCESSING"
    | "FAILED"
    | "CANCELED"
    | "EXPIRED"
    | "UNAVAILABLE"
    | "DISABLED"
    | "STALE"
    | "SUCCEEDED"
    | "COMPLETE";
  userText?: string;
  reply?: AssistantReply;
}
export interface HistoryMessage {
  id: string;
  role: string;
  text: string;
  state: string;
  sequence: string;
}
export const assistantService = {
  historySettings: (p: string) =>
    http.get<AssistantHistorySettings>(`/projects/${p}/assistant/history-settings`),
  updateHistorySettings: (p: string, retentionDays: AssistantRetentionDays) =>
    http.patch<AssistantHistorySettings>(`/projects/${p}/assistant/history-settings`, {
      retentionDays,
    }),
  clearHistory: (p: string) =>
    http.delete<{ deleted: number }>(`/projects/${p}/assistant/conversations`, { confirmed: true }),
  conversations: (p: string, before?: string) =>
    http.get<Conversation[]>(`/projects/${p}/assistant/conversations`, before ? { before } : {}),
  messages: (p: string, c: string, before?: string) =>
    http.get<HistoryMessage[]>(
      `/projects/${p}/assistant/conversations/${c}`,
      before ? { before } : {},
    ),
  remove: (p: string, c: string) => http.delete(`/projects/${p}/assistant/conversations/${c}`),
  capabilities: (p: string) =>
    http.get<{ role: string; enabled: boolean; tools: string[] }>(
      `/projects/${p}/assistant/capabilities`,
    ),
  setEnabled: (p: string, enabled: boolean) =>
    http.patch<{ aiAssistantEnabled: boolean }>(`/projects/${p}/assistant/settings`, { enabled }),
  cancelRequest: (p: string, r: string) =>
    http.post(`/projects/${p}/assistant/requests/${r}/cancel`, {}),
  recover: (p: string, r: string) =>
    http.get<AssistantRecovery>(`/projects/${p}/assistant/requests/${r}`),
  cancelAction: (p: string, a: string) =>
    http.post<{ canceled: boolean }>(`/projects/${p}/assistant/actions/${a}/cancel`, {}),
  chat: (
    p: string,
    message: string,
    language: string,
    sessionId?: string,
    requestId?: string,
    signal?: AbortSignal,
  ) =>
    http.post<AssistantReply>(
      `/projects/${p}/assistant/chat`,
      {
        message,
        language,
        sessionId,
        requestId,
      },
      { signal },
    ),
  confirm: (p: string, a: string) =>
    http.post<
      | {
          result: { id: string; title: string; issueCode: string; syncStatus: string };
          alreadyExecuted?: false;
        }
      | { result: null; alreadyExecuted: true }
    >(`/projects/${p}/assistant/actions/${a}/confirm`, {}),
};
