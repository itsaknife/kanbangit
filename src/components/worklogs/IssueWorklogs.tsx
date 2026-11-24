"use client";
import { Tooltip } from "@/components/ui/Tooltip";
import { useTranslation, useLanguage } from "@/providers/LanguageProvider";
import { useEffect, useState } from "react";
import { Clock3, Plus, TriangleAlert } from "lucide-react";
import { Button, ErrorMessage, Modal, Spinner } from "@/components/ui";
import { useMembersStore } from "@/stores/members.store";
import { useWorklogsStore, worklogKey } from "@/stores/worklogs.store";
import { formatDuration, formatEstimateDuration } from "@/utils/worklog";
import { getErrorMessage } from "@/utils";
import type { Worklog } from "@/types/collaboration.types";
import { WorklogForm } from "./WorklogForm";
import { WorklogRows } from "./WorklogRows";
import { useCollaborationRefresh } from "@/hooks/useCollaborationRefresh";
export function IssueWorklogs({
  repoId,
  issueId,
  issueTitle,
  version,
}: {
  repoId: string;
  issueId: string;
  issueTitle?: string;
  version: string;
}) {
  const t = useTranslation();
  const { language } = useLanguage();
  const entry = useWorklogsStore((s) => s.entries[worklogKey(repoId, { issueId })]);
  const load = useWorklogsStore((s) => s.load),
    save = useWorklogsStore((s) => s.save),
    remove = useWorklogsStore((s) => s.remove),
    busy = useWorklogsStore((s) => s.busy);
  const members = useMembersStore((s) => s.byRepository[repoId]?.members);
  const loadMembers = useMembersStore((s) => s.fetch);
  const [editing, setEditing] = useState<Worklog | "new" | null>(null),
    [deleting, setDeleting] = useState<Worklog | null>(null),
    [error, setError] = useState<string | null>(null);
  useEffect(() => {
    void load(repoId, { issueId });
  }, [repoId, issueId, version, load]);
  useEffect(() => {
    void loadMembers(repoId);
  }, [repoId, loadMembers]);
  useCollaborationRefresh(repoId, () => {
    void load(repoId, { issueId });
  });
  const summary = entry?.summary;
  return (
    <section className="space-y-5 border-t pt-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Clock3 className="h-4 w-4 text-muted-foreground" />
          <h2 className="font-semibold">{t("worklogs.timeTracking")}</h2>
        </div>
        <Button
          variant="secondary"
          size="sm"
          disabled={!entry?.data || busy}
          onClick={() => setEditing("new")}
        >
          <Plus className="h-4 w-4" />
          {t("worklogs.logTime")}
        </Button>
      </div>
      {entry?.error && (
        <ErrorMessage message={entry.error} onRetry={() => load(repoId, { issueId })} />
      )}
      {!entry?.data && entry?.loading && <Spinner />}
      {summary && (
        <dl className="max-w-2xl space-y-3 text-sm">
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
            <dt className="w-28 shrink-0 text-muted-foreground">{t("common.estimate")}</dt>
            <dd className="font-medium">
              {t(formatEstimateDuration(summary.estimateMinutes, language))}
              {summary.combinedEstimateMinutes > (summary.estimateMinutes ?? 0) && (
                <Tooltip content={t("worklogs.subIssueEstimates")}>
                  <span className="ml-2 font-normal text-muted-foreground">
                    (+
                    {t(
                      formatEstimateDuration(
                        summary.combinedEstimateMinutes - (summary.estimateMinutes ?? 0),
                        language,
                      ),
                    )}{" "}
                    sub issue)
                    {" = "}
                    {t(formatEstimateDuration(summary.combinedEstimateMinutes, language))}
                  </span>
                </Tooltip>
              )}
            </dd>
          </div>
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
            <dt className="w-28 shrink-0 text-muted-foreground">{t("worklogs.loggedTime")}</dt>
            <dd className="font-medium">
              {t(formatDuration(summary.directMinutes, language))}
              {summary.directMinutes !== null &&
                summary.combinedMinutes !== null &&
                summary.combinedMinutes > summary.directMinutes && (
                  <Tooltip content={t("worklogs.subIssueLoggedTime")}>
                    <span className="ml-2 font-normal text-muted-foreground">
                      (+
                      {t(formatDuration(summary.combinedMinutes - summary.directMinutes, language))}{" "}
                      sub issue)
                      {" = "}
                      {t(formatDuration(summary.combinedMinutes, language))}
                    </span>
                  </Tooltip>
                )}
              {!summary.treeVisible && (
                <span className="ml-2 font-normal text-muted-foreground">
                  {" "}
                  {t("worklogs.youCannotViewTotalSubIssueTime")}
                </span>
              )}
            </dd>
          </div>
        </dl>
      )}
      {summary && (summary.directOverEstimate || summary.combinedOverEstimate) && (
        <p
          role="status"
          className="flex gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-sm text-amber-700 dark:text-amber-400"
        >
          <TriangleAlert className="h-4 w-4 shrink-0" />
          {[
            summary.directOverEstimate ? t("worklogs.loggedTimeForThisIssueExceedsIts") : "",
            summary.combinedOverEstimate ? t("worklogs.totalTimeIncludingSubIssuesExceedsThe") : "",
          ]
            .filter(Boolean)
            .join(" ")}
        </p>
      )}
      {entry?.data &&
        (entry.data.canView ? (
          <WorklogRows
            rows={entry.data.data}
            repoId={repoId}
            busy={busy}
            onEdit={setEditing}
            onDelete={(row) => {
              setError(null);
              setDeleting(row);
            }}
          />
        ) : (
          <p className="py-3 text-sm text-muted-foreground">
            {t("worklogs.youCanViewThisIssueSWorklogs")}
          </p>
        ))}
      {editing && entry?.data && (
        <Modal
          open
          title={editing === "new" ? t("worklogs.logTime") : t("worklogs.editWorklog")}
          context={issueTitle ?? (editing !== "new" ? editing.issue.title : "KanbanGit")}
          onClose={() => {
            if (!busy) setEditing(null);
          }}
        >
          <WorklogForm
            worklog={editing === "new" ? undefined : editing}
            members={members ?? []}
            canManage={entry.data.canManage}
            currentMemberId={entry.data.currentMemberId}
            busy={busy}
            onCancel={() => setEditing(null)}
            onSave={async (body) => {
              await save(repoId, issueId, body, editing === "new" ? undefined : editing.id);
              setEditing(null);
              await load(repoId, { issueId });
            }}
          />
        </Modal>
      )}
      {deleting && (
        <Modal
          open
          title={t("worklogs.deleteWorklog")}
          onClose={() => {
            if (!busy) setDeleting(null);
          }}
        >
          <div className="space-y-4">
            <p className="text-sm">
              {t("worklogs.deleteWorklog")} {t(formatDuration(deleting.durationMinutes, language))}{" "}
              {t("worklogs.by")} {deleting.member.name}
              {t("worklogs.thisCannotBeUndone")}
            </p>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {t(error)}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" disabled={busy} onClick={() => setDeleting(null)}>
                {t("common.cancel")}
              </Button>
              <Button
                variant="danger"
                loading={busy}
                onClick={async () => {
                  try {
                    await remove(repoId, deleting.id);
                    setDeleting(null);
                    await load(repoId, { issueId });
                  } catch (e) {
                    setError(getErrorMessage(e));
                  }
                }}
              >
                {t("worklogs.deleteWorklog")}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
