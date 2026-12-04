"use client";
import { useEffect, useId } from "react";
import { aiDraftKey, useAiStore } from "@/stores/ai.store";
import type { DuplicateCheckPayload } from "@/types/ai.types";
import { useRepository } from "./useRepository";
import { useCollaborationRefresh } from "./useCollaborationRefresh";
import { useRepoRoom } from "./useRepoRoom";
export function useDuplicateCheck(repoId: string) {
  const { repository, reload } = useRepository(repoId);
  useRepoRoom(repoId);
  useCollaborationRefresh(repoId, reload);
  const enabled = repository?.aiDuplicateDetectionEnabled !== false;
  const scope = useId();
  const entry = useAiStore((s) => s.drafts[aiDraftKey(repoId, scope)]);
  const check = useAiStore((s) => s.check),
    reset = useAiStore((s) => s.reset);
  useEffect(() => () => reset(repoId, scope), [reset, repoId, scope]);
  useEffect(() => {
    if (!enabled) reset(repoId, scope);
  }, [enabled, reset, repoId, scope]);
  return {
    result: enabled ? (entry?.result ?? null) : null,
    checking: enabled && (entry?.checking ?? false),
    check: (payload: DuplicateCheckPayload) =>
      enabled
        ? check(repoId, payload, scope)
        : Promise.resolve({
            isDuplicate: false,
            candidates: [],
            skipped: true,
            reason: "DISABLED" as const,
          }),
    reset: () => reset(repoId, scope),
  };
}
