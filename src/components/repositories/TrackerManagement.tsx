"use client";
import { useTranslation } from "@/providers/LanguageProvider";
import { useEffect, useState, type FormEvent } from "react";
import { useRepoId, useRepository } from "@/hooks";
import { useTrackersStore } from "@/stores/trackers.store";
import { Button, Input, Modal, ErrorMessage, Spinner } from "@/components/ui";
import { Pencil, Plus, Trash2 } from "lucide-react";
import type { Tracker, TrackerInput } from "@/types/tracker.types";
import { TrackerIcon } from "./TrackerIcon";
const blank: TrackerInput = { name: "", prefix: "", color: "#3B82F6", displayOrder: 0 };
export function TrackerManagement() {
  const t = useTranslation();
  const repoId = useRepoId();
  const { repository } = useRepository(repoId);
  const state = useTrackersStore((s) => s.byRepository[repoId]);
  const fetch = useTrackersStore((s) => s.fetch);
  const save = useTrackersStore((s) => s.save);
  const setActive = useTrackersStore((s) => s.setActive);
  const remove = useTrackersStore((s) => s.remove);
  const [deleting, setDeleting] = useState<Tracker | null>(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<string>();
  const [values, setValues] = useState<TrackerInput>(blank);
  useEffect(() => {
    void fetch(repoId);
  }, [repoId, fetch]);
  const edit = (tracker?: Tracker) => {
    setEditing(tracker?.id);
    setValues(
      tracker
        ? {
            name: tracker.name,
            prefix: tracker.prefix,
            color: tracker.color,
            displayOrder: tracker.displayOrder,
          }
        : {
            ...blank,
            displayOrder:
              Math.max(-1, ...(state?.items ?? []).map((item) => item.displayOrder)) + 1,
          },
    );
    setOpen(true);
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    try {
      await save(repoId, values, editing);
      setOpen(false);
    } catch {
      /* Error belongs to this repository's store. */
    }
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Trackers</h1>
        {repository?.canManage && (
          <Button size="sm" onClick={() => edit()}>
            <Plus className="size-3.5" aria-hidden="true" />
            {t("repositories.createTracker")}
          </Button>
        )}
      </div>
      <p className="text-sm text-muted-foreground">
        {t("repositories.trackersAreIndependentOfGitHubLabelsIssue")}
      </p>
      {state?.loading && <Spinner />}
      {state?.error && <ErrorMessage message={state.error} onRetry={() => fetch(repoId, true)} />}
      {state?.actionError && !open && !deleting && <ErrorMessage message={state.actionError} />}
      {state?.loaded && !state.items.some((t) => t.isActive) && (
        <p role="status">{t("repositories.noActiveTrackersTheOwnerMustEnable")}</p>
      )}
      <ul className="divide-y overflow-hidden rounded-lg border">
        {state?.items.map((tracker) => (
          <li
            key={tracker.id}
            className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2.5 hover:bg-muted/30 sm:px-4"
          >
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <TrackerIcon tracker={tracker} />
              <h2 className="truncate text-sm font-medium">{tracker.name}</h2>
              <span className="shrink-0 rounded border bg-muted/30 px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                {tracker.prefix}
              </span>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
              <span
                aria-hidden="true"
                className={`size-1.5 rounded-full ${tracker.isActive ? "bg-emerald-500" : "bg-muted-foreground/50"}`}
              />
              {tracker.isActive ? t("common.active") : t("common.disabled2")}
            </span>
            {repository?.canManage && (
              <div className="flex shrink-0 items-center gap-1">
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={t("repositories.edit") + " " + tracker.name}
                  title={t("repositories.edit")}
                  disabled={state.busy}
                  onClick={() => edit(tracker)}
                >
                  <Pencil className="size-3.5" aria-hidden="true" />
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  className="h-8 min-w-24 text-xs"
                  disabled={state.busy}
                  onClick={() => {
                    void setActive(repoId, tracker.id, !tracker.isActive).catch(() => {});
                  }}
                >
                  {tracker.isActive ? t("repositories.disable") : t("repositories.enable")}
                </Button>
                <Button
                  size="icon"
                  variant="danger-outline"
                  title={t("repositories.deleteTracker")}
                  aria-label={t("repositories.deleteTracker") + " " + tracker.name}
                  disabled={state.busy}
                  onClick={() => setDeleting(tracker)}
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <Modal
        open={open}
        size="sm"
        context={repository?.displayName ?? repository?.fullName ?? "KanbanGit"}
        title={editing ? t("repositories.editTracker") : t("repositories.createTracker")}
        onClose={() => {
          if (!state?.busy) setOpen(false);
        }}
      >
        <form className="space-y-5" onSubmit={submit}>
          <fieldset disabled={state?.busy} className="space-y-4 disabled:opacity-70">
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_9rem]">
              <Input
                id="tracker-name"
                label={t("repositories.trackerName")}
                required
                maxLength={80}
                autoFocus
                value={values.name}
                onChange={(e) => setValues({ ...values, name: e.target.value })}
              />
              <Input
                id="tracker-prefix"
                label="Prefix"
                required
                pattern="[A-Z][A-Z0-9]{1,11}"
                maxLength={12}
                value={values.prefix}
                onChange={(e) => setValues({ ...values, prefix: e.target.value.toUpperCase() })}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {t("repositories.usedPrefixesRemainReservedForThisTracker")}
            </p>
            <div className="space-y-2">
              <label htmlFor="tracker-color" className="text-sm font-medium">
                {t("repositories.color")}
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  id="tracker-color"
                  type="color"
                  required
                  value={values.color}
                  onChange={(e) => setValues({ ...values, color: e.target.value })}
                  className="h-8 w-10 cursor-pointer rounded-md border bg-transparent p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                {["#EF4444", "#F59E0B", "#10B981", "#06B6D4", "#3B82F6", "#8B5CF6", "#64748B"].map(
                  (color) => (
                    <button
                      key={color}
                      type="button"
                      aria-label={t("repositories.color") + " " + color}
                      aria-pressed={values.color.toUpperCase() === color}
                      onClick={() => setValues({ ...values, color })}
                      className="flex size-8 items-center justify-center rounded-md border border-transparent hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:border-ring"
                    >
                      <span
                        className="size-4 rounded-full border border-black/10"
                        style={{ backgroundColor: color }}
                      />
                    </button>
                  ),
                )}
              </div>
            </div>
            <div className="flex min-w-0 items-center gap-2 border-t pt-4 text-sm">
              <TrackerIcon tracker={values} />
              <span className="truncate font-medium">
                {values.name || t("repositories.trackerName")}
              </span>
              <span className="shrink-0 font-mono text-xs text-muted-foreground">
                {values.prefix || "---"}-001
              </span>
            </div>
          </fieldset>
          {state?.actionError && <ErrorMessage message={state.actionError} />}
          <div className="flex justify-end gap-2 border-t pt-4">
            <Button variant="secondary" disabled={state?.busy} onClick={() => setOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" loading={state?.busy}>
              {t("repositories.saveTracker")}
            </Button>
          </div>
        </form>
      </Modal>
      <Modal
        open={!!deleting}
        size="sm"
        context={deleting?.name}
        title={t("repositories.deleteTracker")}
        onClose={() => {
          if (!state?.busy) setDeleting(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          {t("repositories.deleteTrackerConfirm", { name: deleting?.name ?? "" })}
        </p>
        {state?.actionError && (
          <div className="mt-4">
            <ErrorMessage message={state.actionError} />
          </div>
        )}
        <div className="mt-5 flex justify-end gap-2 border-t pt-4">
          <Button variant="secondary" disabled={state?.busy} onClick={() => setDeleting(null)}>
            {t("common.cancel")}
          </Button>
          <Button
            variant="danger"
            loading={state?.busy}
            onClick={async () => {
              if (!deleting) return;
              try {
                await remove(repoId, deleting.id);
                setDeleting(null);
              } catch {
                /* Keep confirmation and store error visible. */
              }
            }}
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
            {t("repositories.deleteTracker")}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
