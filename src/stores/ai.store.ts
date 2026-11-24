"use client";
import { create } from "zustand";
import { aiService } from "@/services/ai.service";
import { ApiError } from "@/services/http";
import type {
  DuplicateCheckPayload,
  DuplicateCheckResult,
  WeeklySummary,
  SummaryRange,
} from "@/types/ai.types";
import { getErrorMessage } from "@/utils";
interface Entry {
  summary: WeeklySummary | null;
  loading: boolean;
  generating: boolean;
  error: string | null;
  generateError: string | null;
}
interface Draft {
  checking: boolean;
  result: DuplicateCheckResult | null;
}
export const aiDraftKey = (id: string, scope = "default") => JSON.stringify([id, scope]);
interface Store {
  byProject: Record<string, Entry>;
  drafts: Record<string, Draft>;
  load: (id: string) => Promise<void>;
  generate: (id: string, range?: SummaryRange) => Promise<void>;
  check: (
    id: string,
    payload: DuplicateCheckPayload,
    scope?: string,
  ) => Promise<DuplicateCheckResult | null>;
  reset: (id: string, scope?: string) => void;
}
const empty = (): Entry => ({
  summary: null,
  loading: false,
  generating: false,
  error: null,
  generateError: null,
});
export const useAiStore = create<Store>((set, get) => {
  const versions = new Map<string, number>(),
    checks = new Map<string, number>();
  const update = (id: string, patch: Partial<Entry>) =>
    set((s) => ({
      byProject: { ...s.byProject, [id]: { ...empty(), ...s.byProject[id], ...patch } },
    }));
  const invalidate = (id: string) => versions.set(id, (versions.get(id) ?? 0) + 1);
  const updateDraft = (key: string, patch: Partial<Draft>) =>
    set((s) => ({
      drafts: {
        ...s.drafts,
        [key]: { ...(s.drafts[key] ?? { checking: false, result: null }), ...patch },
      },
    }));
  return {
    byProject: {},
    drafts: {},
    load: async (id) => {
      invalidate(id);
      const version = versions.get(id);
      update(id, { loading: true, error: null });
      try {
        const summary = await aiService.getLatestSummary(id);
        if (versions.get(id) === version) update(id, { summary, loading: false });
      } catch (e) {
        if (versions.get(id) === version)
          update(id, {
            summary: null,
            loading: false,
            error: e instanceof ApiError && e.status === 404 ? null : getErrorMessage(e),
          });
      }
    },
    generate: async (id, range) => {
      if (get().byProject[id]?.generating) return;
      update(id, { generating: true, generateError: null });
      try {
        const summary = await aiService.generateSummary(id, range);
        invalidate(id);
        update(id, { summary, loading: false, error: null });
      } catch (e) {
        update(id, { generateError: getErrorMessage(e) });
      } finally {
        update(id, { generating: false });
      }
    },
    check: async (id, payload, scope) => {
      const key = aiDraftKey(id, scope);
      const version = (checks.get(key) ?? 0) + 1;
      checks.set(key, version);
      updateDraft(key, { checking: true, result: null });
      try {
        const result = await aiService.checkDuplicate(id, payload);
        if (checks.get(key) !== version) return null;
        updateDraft(key, { result });
        return result;
      } catch {
        return null;
      } finally {
        if (checks.get(key) === version) updateDraft(key, { checking: false });
      }
    },
    reset: (id, scope) => {
      const key = aiDraftKey(id, scope);
      checks.set(key, (checks.get(key) ?? 0) + 1);
      set((s) => {
        const drafts = { ...s.drafts };
        delete drafts[key];
        return { drafts };
      });
    },
  };
});
