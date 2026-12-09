"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRightLeft, Trash2, TriangleAlert } from "lucide-react";
import { Button, Input, Modal, ErrorMessage, Spinner, FormHeader } from "@/components/ui";
import { useRepoId, useRepository } from "@/hooks";
import { useRepositoriesStore } from "@/stores/repositories.store";
import { getErrorMessage } from "@/utils";
import { useTranslation } from "@/providers/LanguageProvider";
import { TransferOwnershipModal } from "./TransferOwnershipModal";
import Link from "next/link";
import { NotificationPreferences } from "@/components/notifications/NotificationPreferences";
import { GithubSyncSettings } from "./GithubSyncSettings";
import { DuplicateDetectionSettings } from "./DuplicateDetectionSettings";
import { ROUTES } from "@/constants";
import { AssistantHistorySettings } from "@/components/ai/AssistantHistorySettings";

export function ProjectSettings({
  notificationsOnly = false,
  assistantOnly = false,
}: { notificationsOnly?: boolean; assistantOnly?: boolean } = {}) {
  const t = useTranslation();
  const id = useRepoId();
  const { repository, loading, error: loadError } = useRepository(id);
  const rename = useRepositoriesStore((s) => s.renameProject);
  const remove = useRepositoriesStore((s) => s.removeProject);
  const router = useRouter();
  const [name, setName] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  if (loading) return <Spinner />;
  if (!repository)
    return (
      <ErrorMessage
        message={loadError ? getErrorMessage(loadError) : t("repositories.projectNotFound")}
      />
    );
  const currentName = repository.displayName ?? repository.fullName;
  const value = name ?? currentName;
  return (
    <section className="mx-auto w-full max-w-3xl space-y-10 py-6">
      <header>
        <h1 className="text-lg font-semibold">
          <FormHeader context={currentName} title={t("common.projectSettings")} />
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("notifications.settingsDescription")}
        </p>
      </header>
      <nav aria-label={t("common.projectSettings")} className="flex gap-4 border-b text-sm">
        {repository.canManage && (
          <Link
            className="pb-2 hover:text-foreground"
            aria-current={!notificationsOnly && !assistantOnly ? "page" : undefined}
            href={`/projects/${id}/settings`}
          >
            {t("common.generalSettings")}
          </Link>
        )}
        <Link
          className="pb-2 hover:text-foreground"
          aria-current={
            !assistantOnly && (notificationsOnly || !repository.canManage) ? "page" : undefined
          }
          href={`/projects/${id}/settings/notifications`}
        >
          {t("common.notifications")}
        </Link>
        <Link
          className="pb-2 hover:text-foreground"
          aria-current={assistantOnly ? "page" : undefined}
          href={`/projects/${id}/settings/assistant`}
        >
          {t("ai.assistant_title")}
        </Link>
      </nav>
      {assistantOnly ? (
        <AssistantHistorySettings
          key={id}
          projectId={id}
          projectName={currentName}
          canManage={repository.canManage}
        />
      ) : repository.canManage && !notificationsOnly ? (
        <>
          <form
            className="space-y-4"
            onSubmit={async (event) => {
              event.preventDefault();
              if (busy || !repository.canManage) return;
              setBusy(true);
              setError(null);
              setSaved(false);
              try {
                await rename(id, value.trim());
                setName(null);
                setSaved(true);
              } catch (e) {
                setError(getErrorMessage(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            <Input
              label={t("repositories.projectName")}
              value={value}
              maxLength={100}
              required
              disabled={!repository.canManage || busy}
              onChange={(e) => {
                setName(e.target.value);
                setSaved(false);
              }}
            />
            <p className="text-xs text-muted-foreground">
              {t("repositories.thisNameIsOnlyUsedInKanbanGit")}
            </p>
            {repository.canManage && (
              <div className="flex justify-end">
                <Button
                  type="submit"
                  size="sm"
                  loading={busy}
                  disabled={!value.trim() || value.trim() === currentName}
                >
                  {t("common.saveChanges")}
                </Button>
              </div>
            )}
            {saved && (
              <p role="status" className="text-sm text-emerald-600">
                {t("common.changesSaved")}
              </p>
            )}
          </form>
          {repository.providerType === "GITHUB" && (
            <GithubSyncSettings
              key={`github-sync:${id}`}
              projectId={id}
              enabled={repository.githubSyncEnabled !== false}
            />
          )}
          {error && !open && <ErrorMessage message={t(error)} />}
          <DuplicateDetectionSettings
            key={`duplicate-detection:${id}`}
            projectId={id}
            enabled={repository.aiDuplicateDetectionEnabled !== false}
          />
          {repository.canManage && (
            <section className="space-y-3 border-t pt-6">
              <h2 className="text-sm font-semibold text-destructive">
                {t("repositories.dangerZone")}
              </h2>
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border p-4">
                <div>
                  <p className="text-sm font-medium">{t("repositories.transferOwnership")}</p>
                  <p className="mt-1 max-w-lg text-xs text-muted-foreground">
                    {t("repositories.transferOwnershipDescription")}
                  </p>
                </div>
                <Button
                  variant="danger-outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => setTransferOpen(true)}
                >
                  <ArrowRightLeft className="size-3.5" aria-hidden="true" />
                  {t("repositories.transferOwnership")}
                </Button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
                <div>
                  <p className="text-sm font-medium">{t("repositories.deleteProject")}</p>
                  <p className="mt-1 max-w-lg text-xs text-muted-foreground">
                    {t("repositories.permanentlyDeleteThisProjectAndItsKanbanGit")}
                  </p>
                </div>
                <Button
                  variant="danger-outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => {
                    setConfirmation("");
                    setError(null);
                    setOpen(true);
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {t("repositories.deleteProject")}
                </Button>
              </div>
            </section>
          )}
          {transferOpen && repository.canManage && (
            <TransferOwnershipModal
              key={`transfer-ownership:${id}`}
              projectId={id}
              projectName={currentName}
              onClose={() => setTransferOpen(false)}
            />
          )}
          <Modal
            size="sm"
            open={open && repository.canManage}
            title={t("repositories.deleteProject")}
            onClose={() => {
              if (!busy) setOpen(false);
            }}
          >
            <form
              className="space-y-5"
              onSubmit={async (event) => {
                event.preventDefault();
                if (busy || confirmation !== currentName) return;
                setBusy(true);
                setError(null);
                try {
                  await remove(id, confirmation);
                  router.replace(ROUTES.workspace);
                } catch (e) {
                  setError(getErrorMessage(e));
                  setBusy(false);
                }
              }}
            >
              <p className="flex gap-2 text-sm text-destructive">
                <TriangleAlert className="h-4 w-4 shrink-0" />
                {t("repositories.thisCannotBeUndoneAllKanbanGitIssues")}
              </p>
              <p className="break-all text-sm">
                {t("repositories.typeTheExactProjectNameToConfirm")} <strong>{currentName}</strong>
              </p>
              <Input
                label={t("repositories.confirmationName")}
                autoComplete="off"
                value={confirmation}
                disabled={busy}
                onChange={(e) => setConfirmation(e.target.value)}
              />
              {error && <ErrorMessage message={t(error)} />}
              <div className="flex justify-end gap-2">
                <Button variant="secondary" disabled={busy} onClick={() => setOpen(false)}>
                  {t("common.cancel")}
                </Button>
                <Button
                  type="submit"
                  variant="danger"
                  loading={busy}
                  disabled={confirmation !== currentName}
                >
                  {t("repositories.iUnderstandDeleteThisProject")}
                </Button>
              </div>
            </form>
          </Modal>
        </>
      ) : (
        <NotificationPreferences key={id} />
      )}
    </section>
  );
}
