"use client";
import { useTranslation } from "@/providers/LanguageProvider";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Trash2 } from "lucide-react";
import {
  buttonClassName,
  Button,
  Modal,
  EmptyState,
  ErrorMessage,
  Select,
  Spinner,
} from "@/components/ui";
import { useIssuesStore } from "@/stores/issues.store";
import { BOARD_COLUMNS, ROUTES } from "@/constants";
import { STATUS_STYLES } from "@/constants/issues";
import { useIssue, useIssueId, useRepoId, useRepository } from "@/hooks";
import { useCollaborationRefresh } from "@/hooks/useCollaborationRefresh";
import { getErrorMessage } from "@/utils";
import { IssueHierarchy } from "./IssueHierarchy";
import { IssueForm } from "./IssueForm";
import { IssueWorklogs } from "@/components/worklogs/IssueWorklogs";
import { IssueComments } from "@/components/comments/IssueComments";
import { IssueSync } from "@/components/sync/IssueSync";

const STATUS_OPTIONS = BOARD_COLUMNS.map((column) => ({
  value: column.status,
  label: column.title,
  icon: (
    <span
      aria-hidden="true"
      className={`block size-2 shrink-0 rounded-full ${STATUS_STYLES[column.status].dot}`}
    />
  ),
}));

export function IssueDetail() {
  const t = useTranslation();
  const repoId = useRepoId();
  const router = useRouter();
  const deleteIssue = useIssuesStore((s) => s.deleteIssue);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const { repository, reload: reloadPermissions } = useRepository(repoId);
  useCollaborationRefresh(repoId, reloadPermissions);
  const issueId = useIssueId();
  const { issue, loading, error, reload, updateIssue, changeStatus } = useIssue(repoId, issueId);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusSaving, setStatusSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [formVersion, setFormVersion] = useState(0);
  if (loading)
    return (
      <div className="flex justify-center py-12">
        <Spinner />
      </div>
    );
  if (error && !issue) return <ErrorMessage message={getErrorMessage(error)} onRetry={reload} />;
  if (!issue) return <EmptyState title={t("issues.issueNotFound")} />;

  return (
    <section className="flex min-h-[calc(100dvh-6rem)] w-full flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={ROUTES.board(repoId)}
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft aria-hidden className="size-3.5" />
            {t("common.back")}
          </Link>
          <span aria-hidden="true" className="h-4 w-px bg-border" />
          <h1 className="text-sm font-medium">
            {issue.issueCode}
            {issue.number !== null && (
              <span className="ml-2 text-xs font-normal text-muted-foreground">
                GitHub #{issue.number}
              </span>
            )}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          {(repository?.canManage || repository?.canDeleteIssues) && (
            <Button
              size="icon"
              variant="danger"
              aria-label={t("issues.deleteIssue")}
              title={t("issues.deleteIssue")}
              disabled={statusSaving || deleting}
              onClick={() => {
                setDeleteError(null);
                setDeleteOpen(true);
              }}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          )}
          {repository?.providerType === "GITHUB" && (
            <IssueSync
              key={issue.id}
              repoId={repoId}
              issueId={issue.id}
              status={issue.syncStatus}
            />
          )}
          {issue.htmlUrl && (
            <a
              href={issue.htmlUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClassName({ variant: "ghost", size: "sm" })}
            >
              {t("issues.openOnGitHub")}
            </a>
          )}
        </div>
      </div>
      {error ? <ErrorMessage message={getErrorMessage(error)} onRetry={reload} /> : null}
      {saved && (
        <p role="status" className="text-sm text-emerald-600 dark:text-emerald-400">
          {t("common.changesSaved")}
        </p>
      )}
      <IssueForm
        initialAssignee={issue.assignees[0]}
        issueId={issue.id}
        key={`${issue.id}-${formVersion}`}
        layout="page"
        submitLabel={t("common.saveChanges")}
        initialValues={{
          title: issue.title,
          body: issue.body ?? "",
          trackerId: issue.trackerId,
          teamId: issue.teamId ?? "",
          assigneeId: issue.assigneeId ?? "",
          startDate: issue.startDate ?? "",
          endDate: issue.endDate ?? "",
          estimateHours: issue.estimateMinutes === null ? "" : String(issue.estimateMinutes / 60),
          parentId: issue.parentId ?? "",
          status: issue.status,
          priority: issue.priority ?? "normal",
          progress: String(issue.progress ?? 0),
        }}
        canUpdateProgress={
          repository?.canManage === true ||
          (!!repository?.currentMemberId && issue.assigneeId === repository.currentMemberId)
        }
        properties={
          <div className="space-y-1.5">
            <Select
              label={t("common.status")}
              appearance="subtle"
              options={STATUS_OPTIONS}
              value={issue.status}
              disabled={statusSaving}
              onChange={async (value) => {
                setStatusSaving(true);
                setStatusError(null);
                setSaved(false);
                try {
                  const status = BOARD_COLUMNS.find((column) => column.status === value)?.status;
                  if (status) await changeStatus(status);
                } catch (err) {
                  setStatusError(getErrorMessage(err));
                } finally {
                  setStatusSaving(false);
                }
              }}
            />
            {statusError && (
              <p role="alert" className="text-xs text-destructive">
                {t(statusError)}
              </p>
            )}
          </div>
        }
        onCancel={() => {
          setFormVersion((v) => v + 1);
          setSaved(false);
        }}
        onSubmit={async (payload) => {
          setSaved(false);
          await updateIssue(payload);
          setSaved(true);
        }}
      />
      <IssueHierarchy key={issue.id} repoId={repoId} issue={issue} />
      <Modal
        open={deleteOpen && !!(repository?.canManage || repository?.canDeleteIssues)}
        title={t("issues.deleteIssue")}
        onClose={() => {
          if (!deleting) setDeleteOpen(false);
        }}
      >
        <p className="text-sm">
          {t("common.delete2")} {issue.issueCode} {t("issues.fromKanbanGitItWillDisappearFromThe")}
        </p>
        {deleteError && <ErrorMessage message={deleteError} />}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" disabled={deleting} onClick={() => setDeleteOpen(false)}>
            {t("common.cancel")}
          </Button>
          <Button
            variant="danger"
            loading={deleting}
            onClick={async () => {
              setDeleting(true);
              setDeleteError(null);
              try {
                await deleteIssue(repoId, issue.id);
                router.replace(ROUTES.issues(repoId));
              } catch (e) {
                setDeleteError(getErrorMessage(e));
                setDeleting(false);
              }
            }}
          >
            {t("issues.deleteIssue")}
          </Button>
        </div>
      </Modal>
      <IssueWorklogs
        key={`time-${issue.id}`}
        repoId={repoId}
        issueId={issue.id}
        issueTitle={issue.title}
        version={`${issue.updatedAt}-${issue.combinedEstimateMinutes}`}
      />
      <IssueComments key={`comments-${issue.id}`} repoId={repoId} issueId={issue.id} />
    </section>
  );
}
