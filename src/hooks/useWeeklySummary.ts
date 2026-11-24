"use client";
import { useEffect } from "react";
import { useAiStore } from "@/stores/ai.store";
import type { SummaryRange } from "@/types/ai.types";
export function useWeeklySummary(repoId: string) {
  const entry = useAiStore((s) => s.byProject[repoId]);
  const load = useAiStore((s) => s.load),
    generate = useAiStore((s) => s.generate);
  useEffect(() => {
    void load(repoId);
  }, [load, repoId]);
  return {
    summary: entry?.summary ?? null,
    loading: entry?.loading ?? true,
    error: entry?.error,
    generating: entry?.generating ?? false,
    generateError: entry?.generateError,
    generate: (range?: SummaryRange) => generate(repoId, range),
  };
}
