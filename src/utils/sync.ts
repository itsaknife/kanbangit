import type { SyncStatus } from "@/types/sync.types";
export const SYNC_LABELS: Record<SyncStatus, string> = {
  SYNCED: "sync.syncedWithGitHub",
  PENDING_SYNC: "sync.pendingGitHubSync",
  NEEDS_ATTENTION: "sync.syncNeedsAttention",
};
export const syncStatusClass = (status: SyncStatus) =>
  status === "NEEDS_ATTENTION"
    ? "text-destructive"
    : status === "SYNCED"
      ? "text-emerald-600 dark:text-emerald-400"
      : "text-muted-foreground";
