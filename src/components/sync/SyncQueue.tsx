"use client";
import { useTranslation } from "@/providers/LanguageProvider";
import Link from "next/link";
import { useCallback, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button, EmptyState, ErrorMessage, Spinner } from "@/components/ui";
import { useRepoId, useRepository } from "@/hooks";
import { useSyncRefresh } from "@/hooks/useSyncRefresh";
import { useSyncStore, syncKey } from "@/stores/sync.store";
import { ROUTES } from "@/constants";
import { formatDateTime, getErrorMessage } from "@/utils";
import { SYNC_LABELS, syncStatusClass } from "@/utils/sync";
export function SyncQueue() {
  const t = useTranslation();
  const repoId = useRepoId(),
    { repository, loading, error } = useRepository(repoId);
  const [page, setPage] = useState(1),
    [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const entry = useSyncStore((s) => s.queues[syncKey(repoId, page)]);
  const load = useSyncStore((s) => s.loadQueue),
    retry = useSyncStore((s) => s.retry);
  const busy = useSyncStore((s) => s.busy[repoId]);
  const paused = (entry?.data?.githubSyncEnabled ?? repository?.githubSyncEnabled) === false;
  const reload = useCallback(() => {
    if (repository?.canManage && repository.providerType === "GITHUB") void load(repoId, page);
  }, [repository, load, repoId, page]);
  useSyncRefresh(repoId, reload);
  const runRetry = async (issueId?: string) => {
    if (paused || busy) return;
    setActionError(null);
    setNotice("");
    try {
      const count = await retry(repoId, issueId);
      setNotice(t("sync.queuedIssues", { value0: count }));
      reload();
    } catch (e) {
      setActionError(getErrorMessage(e));
    }
  };
  if (error) return <ErrorMessage message={getErrorMessage(error)} />;
  if (loading) return <Spinner />;
  if (repository?.providerType === "KANBANGIT")
    return <EmptyState title={t("sync.kanbangitProjectsDoNotUseGitHubSync")} />;
  if (!repository?.canManage) return <EmptyState title={t("sync.onlyTheOwnerCanViewTheSync")} />;
  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">GitHub Sync</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {entry?.data?.pagination.total ?? 0} {t("sync.issuesPendingOrRequiringAttention")}
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href={`/projects/${repoId}/settings#github-sync`}
            className="inline-flex items-center px-2 text-xs text-muted-foreground hover:text-foreground"
          >
            {t("sync.settings")}
          </Link>
          <Button variant="secondary" size="sm" onClick={reload} disabled={entry?.loading}>
            {t("sync.refresh")}
          </Button>
          <Button size="sm" loading={busy} disabled={paused} onClick={() => void runRetry()}>
            {!busy && <RefreshCw aria-hidden className="h-4 w-4" />}
            {t("sync.retryIssuesRequiringAttention")}
          </Button>
        </div>
      </header>
      {paused && (
        <p role="status" className="text-sm text-amber-600 dark:text-amber-400">
          {t("sync.outboundPaused")}
        </p>
      )}
      {actionError && <ErrorMessage message={actionError} />}
      {notice && (
        <p role="status" className="text-sm text-muted-foreground">
          {notice}
        </p>
      )}
      {entry?.error ? (
        <ErrorMessage message={entry.error} onRetry={reload} />
      ) : !entry?.data ? (
        <Spinner />
      ) : (
        <>
          {!entry.data.data.length ? (
            <EmptyState
              title={t("sync.noPendingIssues")}
              description={t("sync.allIssuesAreSyncedWithGitHub")}
            />
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full min-w-[700px] text-left text-sm">
                <thead className="border-b bg-muted/30 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">Issue</th>
                    <th className="px-4 py-3 font-medium">{t("common.status")}</th>
                    <th className="px-4 py-3 font-medium">{t("common.retryAction")}</th>
                    <th className="px-4 py-3 font-medium">{t("sync.lastSynced")}</th>
                    <th className="px-4 py-3">
                      <span className="sr-only">{t("common.actions")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {entry.data.data.map((row) => (
                    <tr key={row.issueId}>
                      <td className="max-w-96 px-4 py-4">
                        <Link
                          href={ROUTES.issueDetail(repoId, row.issueId)}
                          className="block truncate hover:underline"
                        >
                          <span className="mr-2 text-xs text-muted-foreground">
                            {row.issueCode}
                          </span>
                          {row.title}
                        </Link>
                        {row.lastError && (
                          <p className="mt-1 text-xs leading-5 text-destructive">{row.lastError}</p>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`whitespace-nowrap text-xs ${syncStatusClass(row.syncStatus)}`}
                        >
                          {t(SYNC_LABELS[row.syncStatus])}
                        </span>
                        {row.nextRetryAt && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {t("common.retry")}
                            {formatDateTime(row.nextRetryAt)}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-4 text-xs">{row.retryCount}/5</td>
                      <td className="px-4 py-4 text-xs text-muted-foreground">
                        {row.lastSyncedAt ? formatDateTime(row.lastSyncedAt) : "—"}
                      </td>
                      <td className="px-4 py-4">
                        {row.syncStatus === "NEEDS_ATTENTION" && (
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={busy || paused}
                            onClick={() => void runRetry(row.issueId)}
                          >
                            {t("common.retryAction")}
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="flex items-center justify-end gap-3 text-xs text-muted-foreground">
            <Button
              variant="ghost"
              size="sm"
              disabled={page === 1 || entry.loading}
              onClick={() => setPage(page - 1)}
            >
              {t("sync.previous")}
            </Button>
            <span>
              {t("common.page")}
              {page}/{Math.max(1, entry.data.pagination.totalPages)}
            </span>
            <Button
              variant="ghost"
              size="sm"
              disabled={page >= entry.data.pagination.totalPages || entry.loading}
              onClick={() => setPage(page + 1)}
            >
              {t("common.next")}
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
