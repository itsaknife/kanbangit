"use client";
import { useTranslation, useLanguage } from "@/providers/LanguageProvider";
import Link from "next/link";
import { useState } from "react";
import { Link2, Plus, Unlink, ListChecks } from "lucide-react";
import { Button, ErrorMessage, Modal, Select, Spinner } from "@/components/ui";
import { ROUTES, SOCKET_EVENTS, STATUS_TITLES } from "@/constants";
import { useAsync } from "@/hooks/useAsync";
import { useRepository } from "@/hooks/useRepository";
import { useSocketEvent } from "@/hooks/useSocketEvent";
import { useIssuesStore } from "@/stores/issues.store";
import type { Issue, IssueEventPayload } from "@/types";
import { getErrorMessage } from "@/utils";
import { formatEstimateDuration } from "@/utils/worklog";
import { CreateIssueModal } from "./CreateIssueModal";
import { IssueProgressIndicator } from "./IssueProgressIndicator";

export function IssueHierarchy({ repoId, issue }: { repoId: string; issue: Issue }) {
  const t = useTranslation();
  const { language } = useLanguage();
  const loadSubIssues = useIssuesStore((s) => s.loadSubIssues);
  const setParent = useIssuesStore((s) => s.setParent);
  const cascadeClose = useIssuesStore((s) => s.cascadeClose);
  const loadIssue = useIssuesStore((s) => s.loadIssue);
  const createIssue = useIssuesStore((s) => s.createIssue);
  const fetchIssues = useIssuesStore((s) => s.fetchIssues);
  const [creatingChild, setCreatingChild] = useState(false);
  const issues = useIssuesStore((s) => s.byRepository[repoId]?.issues);
  const { repository } = useRepository(repoId);
  const {
    data: children,
    loading,
    error: loadError,
    reload,
  } = useAsync(
    () => loadSubIssues(repoId, issue.id),
    [repoId, issue.id, issue.updatedAt, issue.subIssueEstimateMinutes],
  );
  const [childId, setChildId] = useState("");
  const [linkingChild, setLinkingChild] = useState(false);
  const refreshChildren = ({ repoId: id }: IssueEventPayload) => {
    if (id === repoId) reload();
  };
  useSocketEvent<IssueEventPayload>(SOCKET_EVENTS.issueUpdated, refreshChildren);
  useSocketEvent<IssueEventPayload>(SOCKET_EVENTS.issueCreated, refreshChildren);
  useSocketEvent<IssueEventPayload>(SOCKET_EVENTS.issueDeleted, refreshChildren);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      await loadIssue(repoId, issue.id);
      reload();
      setChildId("");
      setLinkingChild(false);
      setConfirmClose(false);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  const candidates = (issues ?? []).filter(
    (item) => item.id !== issue.id && item.parentId !== issue.id,
  );
  const parent = issue.parent ?? issues?.find((item) => item.id === issue.parentId);
  return (
    <section className="space-y-4 border-t pt-6" aria-label={t("issues.issueRelationships")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          Sub issue
          {children && (
            <span className="text-xs font-normal text-muted-foreground">{children.length}</span>
          )}
        </h2>
        <div className="flex flex-wrap items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() => setLinkingChild((open) => !open)}
            aria-expanded={linkingChild}
          >
            <Link2 className="h-3.5 w-3.5" /> {t("issues.linkExistingIssue")}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={busy}
            onClick={() => setCreatingChild(true)}
          >
            <Plus className="h-3.5 w-3.5" /> {t("issues.createSubIssue2")}
          </Button>
        </div>
      </div>
      <CreateIssueModal
        open={creatingChild}
        parentId={issue.id}
        onClose={() => setCreatingChild(false)}
        onCreate={async (payload) => {
          const child = await createIssue(repoId, payload);
          void loadIssue(repoId, issue.id).catch((err) => setError(getErrorMessage(err)));
          void fetchIssues(repoId);
          reload();
          return child;
        }}
      />
      {issue.parentId && (
        <Link className="block text-sm underline" href={ROUTES.issueDetail(repoId, issue.parentId)}>
          {t("common.parentIssueLabel")}
          {parent ? parent.issueCode + " · " + parent.title : issue.parentId}
        </Link>
      )}
      {loading && <Spinner />}
      {loadError ? <ErrorMessage message={getErrorMessage(loadError)} onRetry={reload} /> : null}
      {!loading && !loadError && !children?.length && (
        <p className="text-sm text-muted-foreground">{t("issues.noSubIssuesYet")}</p>
      )}
      <ul className="divide-y">
        {children?.map((child) => (
          <li
            key={child.id}
            className="grid grid-cols-1 items-center gap-2 py-2 text-sm sm:grid-cols-[minmax(0,1fr)_auto_auto_auto]"
          >
            <Link
              className="flex min-w-0 flex-1 flex-col gap-0.5 hover:underline sm:flex-row sm:items-center sm:gap-3"
              href={ROUTES.issueDetail(repoId, child.id)}
            >
              <span className="shrink-0 font-mono text-xs text-muted-foreground">
                {child.issueCode}
              </span>
              <span className="truncate">{child.title}</span>
            </Link>
            <span className="shrink-0 text-xs text-muted-foreground">
              {t(STATUS_TITLES[child.status])}
            </span>
            <span className="hidden text-xs text-muted-foreground sm:block">
              {t(formatEstimateDuration(child.combinedEstimateMinutes, language))}
            </span>
            <div className="flex justify-center">
              <IssueProgressIndicator progress={child.progress} />
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t("issues.unlinkFromParentIssue", { value0: child.issueCode })}
              title={t("issues.unlinkFromParentIssue2")}
              disabled={busy}
              onClick={() => void run(() => setParent(repoId, child.id, null))}
            >
              <Unlink className="h-3.5 w-3.5" />
            </Button>
          </li>
        ))}
      </ul>
      {linkingChild && (
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-0 flex-1">
            <Select
              label={t("issues.linkExistingIssue")}
              placeholder={t("issues.selectAnIssueToLink")}
              value={childId}
              options={candidates.map((child) => ({
                value: child.id,
                label: child.issueCode + " · " + child.title,
              }))}
              onChange={setChildId}
              disabled={busy}
            />
          </div>
          <Button
            className="h-10"
            disabled={!childId || busy}
            onClick={() => void run(() => setParent(repoId, childId, issue.id))}
          >
            {t("issues.linkIssue")}
          </Button>
          <Button
            variant="ghost"
            className="h-10"
            disabled={busy}
            onClick={() => setLinkingChild(false)}
          >
            {t("common.cancel")}
          </Button>
        </div>
      )}
      {repository?.canManage && !!children?.length && (
        <div className="flex justify-end">
          <Button
            variant="secondary"
            size="sm"
            disabled={busy}
            onClick={() => {
              setError(null);
              setConfirmClose(true);
            }}
          >
            <ListChecks className="h-3.5 w-3.5" /> {t("issues.closeIssueAndSubIssues")}
          </Button>
        </div>
      )}
      {error && <ErrorMessage message={t(error)} />}
      <Modal
        open={confirmClose && repository?.canManage === true}
        title={t("issues.closeIssueAndAllSubIssues")}
        onClose={() => {
          if (!busy) setConfirmClose(false);
        }}
      >
        <p className="mb-5 text-sm">
          {t("common.close")} {issue.issueCode} {t("issues.andAllNestedSubIssuesTheIssues")}
        </p>
        <p className="mb-5 text-sm font-medium text-destructive">
          {t("issues.allLoggedTimeForThisIssueAnd")}
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" disabled={busy} onClick={() => setConfirmClose(false)}>
            {t("common.cancel")}
          </Button>
          <Button
            variant="danger"
            loading={busy}
            disabled={!repository?.canManage}
            onClick={() => void run(() => cascadeClose(repoId, issue.id))}
          >
            {t("issues.closeAllAndDeleteLoggedTime")}
          </Button>
        </div>
        {error && <ErrorMessage message={t(error)} />}
      </Modal>
    </section>
  );
}
