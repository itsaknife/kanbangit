"use client";
import { create } from "zustand";
import { assistantService, type AssistantReply } from "@/services/assistant.service";
import type { Conversation, HistoryMessage } from "@/services/assistant.service";
import { assistantErrorKey } from "@/utils/assistantError";
interface Entry {
  requestId?: string;
  requestText?: string;
  olderCursor?: string;
  messages: { role: string; text: string; state?: string }[];
  sessionId?: string;
  pending?: AssistantReply["action"];
  busy: boolean;
  error?: string;
}
const empty = (): Entry => ({ messages: [], busy: false });
export const useAssistantStore = create<{
  byProject: Record<string, Entry>;
  history: Record<string, { items: Conversation[]; cursor?: string; loading: boolean }>;
  list: (p: string, more?: boolean) => Promise<void>;
  open: (p: string, c: string, more?: boolean) => Promise<void>;
  remove: (p: string, c: string) => Promise<void>;
  send: (p: string, text: string, lang: string) => Promise<void>;
  confirm: (p: string) => Promise<void>;
  reset: (p: string) => void;
  clear: () => void;
  cancel: (p: string) => void;
}>((set, get) => {
  const update = (p: string, patch: Partial<Entry>) =>
    set((s) => ({
      byProject: { ...s.byProject, [p]: { ...empty(), ...s.byProject[p], ...patch } },
    }));
  let epoch = 0;
  const versions = new Map<string, number>();
  return {
    byProject: {},
    history: {},
    clear: () => {
      epoch++;
      for (const key of versions.keys()) versions.set(key, (versions.get(key) ?? 0) + 1);
      set({ byProject: {}, history: {} });
    },
    list: async (p, more = false) => {
      const currentEpoch = epoch;
      const prev = get().history[p];
      set((s) => ({ history: { ...s.history, [p]: { items: prev?.items ?? [], loading: true } } }));
      try {
        const rows = await assistantService.conversations(p, more ? prev?.cursor : undefined);
        if (currentEpoch !== epoch) return;
        set((s) => ({
          history: {
            ...s.history,
            [p]: {
              items: [...(more ? (prev?.items ?? []) : []), ...rows.slice(0, 20)],
              cursor: rows.length > 20 ? rows[19].id : undefined,
              loading: false,
            },
          },
        }));
      } catch (error) {
        if (currentEpoch !== epoch) return;
        update(p, { error: assistantErrorKey(error) });
        set((s) => ({
          history: {
            ...s.history,
            [p]: { items: prev?.items ?? [], cursor: prev?.cursor, loading: false },
          },
        }));
      }
    },
    open: async (p, c, more = false) => {
      if (get().byProject[p]?.busy) return;
      const version = (versions.get(p) ?? 0) + 1;
      versions.set(p, version);
      const previous = get().byProject[p];
      update(p, { busy: true, error: undefined, pending: undefined });
      try {
        const rows = await assistantService.messages(
          p,
          c,
          more ? previous?.olderCursor : undefined,
        );
        if (versions.get(p) !== version) return;
        const messages = rows
          .slice(0, 30)
          .reverse()
          .map((m: HistoryMessage) => ({ role: m.role, text: m.text, state: m.state }));
        update(p, {
          sessionId: c,
          messages: [...messages, ...(more ? (previous?.messages ?? []) : [])],
          olderCursor: rows.length > 30 ? rows[29].sequence : undefined,
          requestId: undefined,
          requestText: undefined,
        });
      } catch (error) {
        update(p, { error: assistantErrorKey(error) });
      } finally {
        if (versions.get(p) === version) update(p, { busy: false });
      }
    },
    remove: async (p, c) => {
      try {
        await assistantService.remove(p, c);
      } catch (error) {
        update(p, { error: assistantErrorKey(error) });
        throw error;
      }
      if (get().byProject[p]?.sessionId === c) get().reset(p);
      await get().list(p);
    },

    reset: (p) => {
      versions.set(p, (versions.get(p) ?? 0) + 1);
      update(p, {
        ...empty(),
        sessionId: undefined,
        pending: undefined,
        error: undefined,
        olderCursor: undefined,
        requestId: undefined,
        requestText: undefined,
      });
    },
    cancel: (p) => update(p, { pending: undefined }),
    send: async (p, text, lang) => {
      const e = get().byProject[p] ?? empty();
      if (e.busy || e.pending) return;
      const version = versions.get(p) ?? 0;
      const requestId = e.requestText === text && e.requestId ? e.requestId : crypto.randomUUID();
      update(p, { busy: true, error: undefined, requestId, requestText: text });
      try {
        const r = await assistantService.chat(p, text, lang, e.sessionId, requestId);
        if ((versions.get(p) ?? 0) !== version) return;
        update(p, {
          sessionId: r.sessionId,
          messages: [
            ...e.messages,
            { role: "user", text },
            { role: "assistant", text: r.text },
          ].slice(-20),
          pending: r.action,
          requestId: undefined,
          requestText: undefined,
        });
      } catch (error) {
        if ((versions.get(p) ?? 0) === version) update(p, { error: assistantErrorKey(error) });
      } finally {
        if ((versions.get(p) ?? 0) === version) update(p, { busy: false });
      }
    },
    confirm: async (p) => {
      const version = versions.get(p) ?? 0;
      const e = get().byProject[p];
      if (!e?.pending || e.busy) return;
      update(p, { busy: true, error: undefined });
      try {
        const r = await assistantService.confirm(p, e.pending.id);
        if ((versions.get(p) ?? 0) !== version) return;
        update(p, {
          pending: undefined,
          messages: [
            ...e.messages,
            {
              role: "result",
              text:
                r.result.title ?? String(e.pending.payload.title ?? e.pending.before?.title ?? ""),
            },
          ],
        });
      } catch (error) {
        update(p, { error: assistantErrorKey(error) });
      } finally {
        update(p, { busy: false });
      }
    },
  };
});
