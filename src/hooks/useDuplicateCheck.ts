"use client";
import { useEffect, useId } from "react";
import { aiDraftKey, useAiStore } from "@/stores/ai.store";
import type { DuplicateCheckPayload } from "@/types/ai.types";
export function useDuplicateCheck(repoId: string) {
  const scope = useId();
  const entry = useAiStore((s) => s.drafts[aiDraftKey(repoId, scope)]);
  const check = useAiStore((s) => s.check),
    reset = useAiStore((s) => s.reset);
  useEffect(() => () => reset(repoId, scope), [reset, repoId, scope]);
  return {
    result: entry?.result ?? null,
    checking: entry?.checking ?? false,
    check: (payload: DuplicateCheckPayload) => check(repoId, payload, scope),
    reset: () => reset(repoId, scope),
  };
}
