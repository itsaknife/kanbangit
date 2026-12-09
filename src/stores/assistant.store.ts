"use client";
import { create } from "zustand";
import { assistantService, type AssistantReply } from "@/services/assistant.service";
import type { Conversation, HistoryMessage } from "@/services/assistant.service";
import { assistantErrorKey } from "@/utils/assistantError";
import {
  readAssistantRequest,
  writeAssistantRequest,
  clearAssistantRequests,
} from "@/utils/assistantRecovery";
import type {
  AssistantHistorySettings,
  AssistantRetentionDays,
} from "@/types/assistant-history.types";
interface Entry {
  requestId?: string;
  requestText?: string;
  recovery?: "UNKNOWN" | "PROCESSING" | "NOT_FOUND";
  olderCursor?: string;
  messages: { role: string; text: string; state?: string; requestId?: string }[];
  sessionId?: string;
  pending?: AssistantReply["action"];
  busy: boolean;
  processing?: "loading" | "chat" | "confirm" | "cancel" | "recover";
  error?: string;
}
const empty = (): Entry => ({ messages: [], busy: false });

export const useAssistantStore = create<{
  byProject: Record<string, Entry>;
  history: Record<string, { items: Conversation[]; cursor?: string; loading: boolean }>;
  settings: Record<
    string,
    { data?: AssistantHistorySettings; loading: boolean; saving: boolean; error?: string }
  >;
  capabilities: Record<
    string,
    { enabled: boolean; tools: string[]; loading: boolean; error?: string }
  >;
  loadCapabilities: (p: string, force?: boolean) => Promise<void>;
  setEnabled: (p: string, enabled: boolean) => Promise<void>;
  latest: (p: string) => Promise<void>;
  stop: (p: string) => Promise<void>;
  initialize: (userId?: string) => void;
  recover: (p: string) => Promise<void>;
  loadSettings: (p: string) => Promise<void>;
  saveSettings: (p: string, days: AssistantRetentionDays) => Promise<boolean>;
  clearHistory: (p: string) => Promise<boolean>;
  list: (p: string, more?: boolean) => Promise<void>;
  open: (p: string, c: string, more?: boolean) => Promise<void>;
  remove: (p: string, c: string) => Promise<void>;
  send: (p: string, text: string, lang: string) => Promise<void>;
  confirm: (p: string) => Promise<void>;
  reset: (p: string) => void;
  clear: () => void;
  cancel: (p: string) => Promise<void>;
}>((set, get) => {
  const update = (p: string, patch: Partial<Entry>) =>
    set((s) => ({
      byProject: { ...s.byProject, [p]: { ...empty(), ...s.byProject[p], ...patch } },
    }));
  let epoch = 0;
  let account: string | undefined;
  const versions = new Map<string, number>();
  const settingsVersions = new Map<string, number>();
  const historyVersions = new Map<string, number>();
  const controllers = new Map<string, AbortController>();
  const capabilityVersions = new Map<string, number>();
  const updateSettings = (
    p: string,
    patch: Partial<{
      data: AssistantHistorySettings;
      loading: boolean;
      saving: boolean;
      error: string | undefined;
    }>,
  ) =>
    set((s) => ({
      settings: {
        ...s.settings,
        [p]: { ...(s.settings[p] ?? { loading: false, saving: false }), ...patch },
      },
    }));
  return {
    byProject: {},
    history: {},
    settings: {},
    capabilities: {},
    initialize: (userId) => {
      if (account === userId) return;
      if (account) clearAssistantRequests(account);
      for (const controller of controllers.values()) controller.abort();
      controllers.clear();
      for (const p of new Set([...versions.keys(), ...Object.keys(get().byProject)]))
        versions.set(p, (versions.get(p) ?? 0) + 1);
      epoch++;
      account = userId;
      set({ byProject: {}, history: {}, settings: {}, capabilities: {} });
    },
    recover: async (p) => {
      const entry = get().byProject[p] ?? empty();
      const marker = readAssistantRequest(account, p);
      const id = entry.requestId ?? marker?.requestId;
      if (!id || entry.busy || get().settings[p]?.saving) return;
      const currentEpoch = epoch,
        version = versions.get(p) ?? 0;
      const current = () => currentEpoch === epoch && version === (versions.get(p) ?? 0);
      update(p, { busy: true, processing: "recover", requestId: id, error: undefined });
      try {
        const result = await assistantService.recover(p, id);
        if (!current()) return;
        if (result.state === "PROCESSING" || result.state === "NOT_FOUND") {
          update(p, { recovery: result.state });
          return;
        }
        writeAssistantRequest(account, p);
        if (result.reply) {
          const reply = result.reply;
          const prior = entry.messages.filter((m) => m.requestId !== id);
          update(p, {
            sessionId: reply.sessionId,
            requestId: undefined,
            requestText: undefined,
            recovery: undefined,
            messages: [
              ...prior,
              ...(result.userText
                ? [{ role: "user", text: result.userText, state: "COMPLETE", requestId: id }]
                : []),
              { role: "assistant", text: reply.text },
            ],
            pending: reply.action,
          });
        } else {
          update(p, {
            requestId: undefined,
            requestText: undefined,
            recovery: undefined,
            pending: undefined,
            messages: entry.messages.map((m) =>
              m.requestId === id ? { ...m, state: "FAILED" } : m,
            ),
            error:
              result.state === "SUCCEEDED"
                ? undefined
                : `ai.assistant_recovery_${result.state.toLowerCase()}`,
          });
          if (result.state === "SUCCEEDED")
            update(p, {
              messages: [
                ...entry.messages.map((m) =>
                  m.requestId === id ? { ...m, state: "COMPLETE" } : m,
                ),
                { role: "receipt", text: "ai.assistant_recovery_succeeded" },
              ],
            });
        }
      } catch (error) {
        if (current()) update(p, { recovery: "UNKNOWN", error: assistantErrorKey(error) });
      } finally {
        if (current()) update(p, { busy: false, processing: undefined });
      }
    },
    loadCapabilities: async (p, force = false) => {
      if (get().capabilities[p]?.loading && !force) return;
      const currentEpoch = epoch;
      const version = (capabilityVersions.get(p) ?? 0) + 1;
      capabilityVersions.set(p, version);
      set((s) => ({
        capabilities: { ...s.capabilities, [p]: { enabled: true, tools: [], loading: true } },
      }));
      try {
        const data = await assistantService.capabilities(p);
        if (currentEpoch !== epoch || capabilityVersions.get(p) !== version) return;
        set((s) => ({ capabilities: { ...s.capabilities, [p]: { ...data, loading: false } } }));
        if (!data.enabled) {
          if (get().byProject[p]?.processing === "chat") await get().stop(p);
          update(p, { pending: undefined });
        }
      } catch (error) {
        if (currentEpoch === epoch && capabilityVersions.get(p) === version)
          set((s) => ({
            capabilities: {
              ...s.capabilities,
              [p]: { enabled: false, tools: [], loading: false, error: assistantErrorKey(error) },
            },
          }));
      }
    },
    setEnabled: async (p, enabled) => {
      await assistantService.setEnabled(p, enabled);
      await get().loadCapabilities(p, true);
    },
    latest: async (p) => {
      if (readAssistantRequest(account, p) || get().byProject[p]?.recovery) {
        await get().recover(p);
        return;
      }
      if (
        get().byProject[p]?.sessionId ||
        get().byProject[p]?.messages.length ||
        get().byProject[p]?.busy
      )
        return;
      const version = versions.get(p) ?? 0;
      const currentEpoch = epoch;
      await get().list(p);
      if (currentEpoch !== epoch || version !== (versions.get(p) ?? 0)) return;
      const recent = get().history[p]?.items[0];
      if (recent && !get().byProject[p]?.messages.length && !get().byProject[p]?.busy)
        await get().open(p, recent.id);
    },
    stop: async (p) => {
      const entry = get().byProject[p];
      if (!entry?.requestId || (entry.processing !== "chat" && !entry.recovery)) return;
      const r = entry.requestId;
      const version = (versions.get(p) ?? 0) + 1;
      versions.set(p, version);
      update(p, {
        busy: true,
        processing: "cancel",
      });
      try {
        await assistantService.cancelRequest(p, r);
        controllers.get(p)?.abort();
        controllers.delete(p);
        if (versions.get(p) !== version) return;
        writeAssistantRequest(account, p);
        update(p, {
          requestId: undefined,
          requestText: undefined,
          recovery: undefined,
          pending: undefined,
          messages: entry.messages.map((m) =>
            m.requestId === r ? { ...m, state: "CANCELED" } : m,
          ),
        });
      } catch {
        controllers.get(p)?.abort();
        controllers.delete(p);
        if (versions.get(p) === version)
          update(p, { recovery: "UNKNOWN", error: "ai.assistant_cancel_failed" });
      } finally {
        if (versions.get(p) === version) update(p, { busy: false, processing: undefined });
      }
    },
    loadSettings: async (p) => {
      if (get().settings[p]?.saving || get().settings[p]?.loading) return;
      const currentEpoch = epoch;
      const version = (settingsVersions.get(p) ?? 0) + 1;
      settingsVersions.set(p, version);
      updateSettings(p, { loading: true, error: undefined });
      try {
        const data = await assistantService.historySettings(p);
        if (currentEpoch === epoch && settingsVersions.get(p) === version)
          updateSettings(p, { data, loading: false });
      } catch (error) {
        if (currentEpoch === epoch && settingsVersions.get(p) === version)
          updateSettings(p, { loading: false, error: assistantErrorKey(error) });
      }
    },
    saveSettings: async (p, days) => {
      if (get().settings[p]?.saving) return false;
      const currentEpoch = epoch;
      settingsVersions.set(p, (settingsVersions.get(p) ?? 0) + 1);
      updateSettings(p, { saving: true, loading: false, error: undefined });
      try {
        const data = await assistantService.updateHistorySettings(p, days);
        if (currentEpoch !== epoch) return false;
        updateSettings(p, { data, saving: false });
        get().reset(p);
        await get().list(p);
        return true;
      } catch (error) {
        if (currentEpoch === epoch)
          updateSettings(p, { saving: false, error: assistantErrorKey(error) });
        return false;
      }
    },
    clearHistory: async (p) => {
      if (get().settings[p]?.saving) return false;
      const currentEpoch = epoch;
      updateSettings(p, { saving: true, error: undefined });
      try {
        await assistantService.clearHistory(p);
        if (currentEpoch !== epoch) return false;
        writeAssistantRequest(account, p);
        controllers.get(p)?.abort();
        controllers.delete(p);
        update(p, { busy: false, recovery: undefined, requestId: undefined });
        historyVersions.set(p, (historyVersions.get(p) ?? 0) + 1);
        get().reset(p);
        set((s) => ({ history: { ...s.history, [p]: { items: [], loading: false } } }));
        updateSettings(p, { saving: false });
        return true;
      } catch (error) {
        if (currentEpoch === epoch)
          updateSettings(p, { saving: false, error: assistantErrorKey(error) });
        return false;
      }
    },
    clear: () => {
      clearAssistantRequests();
      for (const controller of controllers.values()) controller.abort();
      controllers.clear();
      epoch++;
      for (const key of new Set([...versions.keys(), ...Object.keys(get().byProject)]))
        versions.set(key, (versions.get(key) ?? 0) + 1);
      set({ byProject: {}, history: {}, settings: {}, capabilities: {} });
    },
    list: async (p, more = false) => {
      const currentEpoch = epoch;
      const version = (historyVersions.get(p) ?? 0) + 1;
      historyVersions.set(p, version);
      const prev = get().history[p];
      set((s) => ({ history: { ...s.history, [p]: { items: prev?.items ?? [], loading: true } } }));
      try {
        const rows = await assistantService.conversations(p, more ? prev?.cursor : undefined);
        if (currentEpoch !== epoch || historyVersions.get(p) !== version) return;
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
        if (currentEpoch !== epoch || historyVersions.get(p) !== version) return;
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
      if (
        get().byProject[p]?.busy ||
        get().byProject[p]?.recovery ||
        readAssistantRequest(account, p) ||
        get().settings[p]?.saving
      )
        return;
      const version = (versions.get(p) ?? 0) + 1;
      versions.set(p, version);
      const previous = get().byProject[p];
      update(p, { busy: true, processing: "loading", error: undefined, pending: undefined });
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
        if (versions.get(p) === version) update(p, { error: assistantErrorKey(error) });
      } finally {
        if (versions.get(p) === version) update(p, { busy: false, processing: undefined });
      }
    },
    remove: async (p, c) => {
      try {
        await assistantService.remove(p, c);
      } catch (error) {
        update(p, { error: assistantErrorKey(error) });
        throw error;
      }
      if (get().byProject[p]?.sessionId === c) {
        writeAssistantRequest(account, p);
        controllers.get(p)?.abort();
        controllers.delete(p);
        update(p, { busy: false, recovery: undefined, requestId: undefined });
        get().reset(p);
      }
      await get().list(p);
    },

    reset: (p) => {
      if (
        get().byProject[p]?.busy ||
        get().byProject[p]?.recovery ||
        readAssistantRequest(account, p)
      )
        return;
      if (get().byProject[p]?.processing === "chat") void get().stop(p);
      versions.set(p, (versions.get(p) ?? 0) + 1);
      update(p, {
        ...empty(),
        sessionId: undefined,
        pending: undefined,
        error: undefined,
        olderCursor: undefined,
        requestId: undefined,
        requestText: undefined,
        processing: undefined,
      });
    },
    cancel: async (p) => {
      const entry = get().byProject[p];
      if (!entry?.pending || entry.busy) return;
      const actionId = entry.pending.id;
      const currentEpoch = epoch;
      const version = versions.get(p) ?? 0;
      const current = () => currentEpoch === epoch && version === (versions.get(p) ?? 0);
      update(p, { busy: true, processing: "cancel", error: undefined });
      try {
        await assistantService.cancelAction(p, actionId);
        if (current() && get().byProject[p]?.pending?.id === actionId)
          update(p, { pending: undefined });
      } catch {
        if (current()) update(p, { error: "ai.assistant_cancel_failed" });
      } finally {
        if (current()) update(p, { busy: false, processing: undefined });
      }
    },
    send: async (p, text, lang) => {
      const e = get().byProject[p] ?? empty();
      if (e.busy || e.pending || get().settings[p]?.saving) return;
      if (e.recovery || readAssistantRequest(account, p)) {
        await get().recover(p);
        return;
      }
      const version = versions.get(p) ?? 0;
      if (get().capabilities[p]?.enabled === false) return;
      const requestId = crypto.randomUUID();
      writeAssistantRequest(account, p, { requestId, startedAt: Date.now() });
      const controller = new AbortController();
      controllers.set(p, controller);
      const prior = e.messages.filter(
        (m) =>
          !(m.role === "user" && m.text === text && ["FAILED", "CANCELED"].includes(m.state ?? "")),
      );
      const messages = [...prior, { role: "user", text, state: "PENDING", requestId }];
      update(p, {
        busy: true,
        processing: "chat",
        error: undefined,
        requestId,
        requestText: text,
        messages,
      });
      try {
        const r = await assistantService.chat(
          p,
          text,
          lang,
          e.sessionId,
          requestId,
          controller.signal,
        );
        if ((versions.get(p) ?? 0) !== version) return;
        writeAssistantRequest(account, p);
        update(p, {
          sessionId: r.sessionId,
          messages: [
            ...messages.map((m) => (m.requestId === requestId ? { ...m, state: "COMPLETE" } : m)),
            { role: "assistant", text: r.text },
          ].slice(-20),
          pending: r.action,
          requestId: undefined,
          requestText: undefined,
        });
      } catch (error) {
        if ((versions.get(p) ?? 0) === version) {
          update(p, {
            error: assistantErrorKey(error),
            messages: messages.map((m) =>
              m.requestId === requestId ? { ...m, state: "FAILED" } : m,
            ),
          });
          update(p, { recovery: "UNKNOWN" });
        }
      } finally {
        if ((versions.get(p) ?? 0) === version) {
          controllers.delete(p);
          update(p, { busy: false, processing: undefined });
        }
      }
    },
    confirm: async (p) => {
      const version = versions.get(p) ?? 0;
      const e = get().byProject[p];
      if (!e?.pending || e.busy || get().settings[p]?.saving) return;
      update(p, { busy: true, processing: "confirm", error: undefined });
      try {
        const r = await assistantService.confirm(p, e.pending.id);
        if ((versions.get(p) ?? 0) !== version) return;
        update(p, {
          pending: undefined,
          messages: [
            ...e.messages,
            {
              role: r.alreadyExecuted ? "receipt" : "result",
              text: r.alreadyExecuted
                ? "ai.assistant_already_executed"
                : (r.result.title ??
                  String(e.pending.payload.title ?? e.pending.before?.title ?? "")),
            },
          ],
        });
      } catch (error) {
        if ((versions.get(p) ?? 0) === version) update(p, { error: assistantErrorKey(error) });
      } finally {
        if ((versions.get(p) ?? 0) === version) update(p, { busy: false, processing: undefined });
      }
    },
  };
});
