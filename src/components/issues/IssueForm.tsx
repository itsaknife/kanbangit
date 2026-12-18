"use client";
import { useTranslation } from "@/providers/LanguageProvider";
import { ISSUE_PRIORITIES } from "@/utils/issuePriority";
import type { IssuePriority } from "@/types/issue.types";
import { PriorityIcon } from "./IssuePriority";
import { IssueProgressSlider } from "./IssueProgressSlider";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useTrackersStore } from "@/stores/trackers.store";
import { useTeamsStore } from "@/stores/teams.store";
import {
  Avatar,
  Button,
  DatePicker,
  Input,
  Select,
  Textarea,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui";
import { Clock3, GitBranch, UserRound } from "lucide-react";
import { TrackerIcon } from "@/components/repositories/TrackerIcon";
import { useAssignees, useDuplicateCheck, useRepoId } from "@/hooks";
import type { CreateIssuePayload, UserSummary } from "@/types";
import { getErrorMessage } from "@/utils";
import { DuplicateWarning } from "./DuplicateWarning";
import { BOARD_COLUMNS } from "@/constants";
import { STATUS_STYLES } from "@/constants/issues";
import { useIssuesStore } from "@/stores/issues.store";
import type { IssueStatus } from "@/types";
interface IssueFormValues {
  priority: IssuePriority;
  progress: string;
  title: string;
  body: string;
  assigneeId: string;
  startDate: string;
  endDate: string;
  estimateHours: string;
  parentId: string;
  status: IssueStatus;
  trackerId: string;
  teamId: string;
}
type IssueFormPayload = CreateIssuePayload & { progress?: number };
interface IssueFormProps {
  initialValues?: Partial<IssueFormValues>;
  issueId?: string;
  initialAssignee?: UserSummary;
  submitLabel: string;
  checkDuplicate?: boolean;
  onSubmit: (payload: IssueFormPayload) => Promise<void>;
  onCancel: () => void;
  layout?: "dialog" | "page";
  properties?: ReactNode;
  canUpdateProgress?: boolean;
}
export function IssueForm({
  initialValues,
  issueId,
  initialAssignee,
  submitLabel,
  checkDuplicate = false,
  onSubmit,
  onCancel,
  layout = "dialog",
  properties,
  canUpdateProgress = false,
}: IssueFormProps) {
  const t = useTranslation();
  const repoId = useRepoId();
  const [values, setValues] = useState<IssueFormValues>({
    title: "",
    body: "",
    assigneeId: "",
    startDate: "",
    endDate: "",
    estimateHours: "",
    parentId: "",
    status: "todo",
    priority: "normal",
    progress: "0",
    trackerId: "",
    teamId: "",
    ...initialValues,
  });
  const [progressChanged, setProgressChanged] = useState(false);
  const { assignees, loading: assigneesLoading, error: assigneesError } = useAssignees(repoId);
  const teams = useTeamsStore((s) => s.byProject[repoId]);
  const loadTeams = useTeamsStore((s) => s.load);
  const [automaticTeam, setAutomaticTeam] = useState(!initialValues?.teamId);
  const teamId =
    !issueId && automaticTeam
      ? teams?.data.find((team) =>
          team.members.some((member) => member.repositoryMemberId === values.assigneeId),
        )?.id || ""
      : values.teamId;
  const waitingForTeam =
    !issueId && automaticTeam && !!values.assigneeId && (!teams?.loaded || teams.loading);
  useEffect(() => {
    void loadTeams(repoId);
  }, [repoId, loadTeams]);
  const issueState = useIssuesStore((s) => s.byRepository[repoId]);
  const fetchIssues = useIssuesStore((s) => s.fetchIssues);
  useEffect(() => {
    if (!issueState?.loaded && !issueState?.loading && !issueState?.error) void fetchIssues(repoId);
  }, [repoId, fetchIssues, issueState?.loaded, issueState?.loading, issueState?.error]);
  const parentOptions = (issueState?.issues ?? []).filter((item) => item.id !== issueId);

  const trackerState = useTrackersStore((s) => s.byRepository[repoId]);
  const fetchTrackers = useTrackersStore((s) => s.fetch);
  useEffect(() => {
    void fetchTrackers(repoId);
  }, [repoId, fetchTrackers]);
  const activeTrackers = trackerState?.items.filter((t) => t.isActive) ?? [];
  const selectedInactive = trackerState?.items.find(
    (t) => t.id === initialValues?.trackerId && !t.isActive,
  );
  const trackerOptions = selectedInactive ? [...activeTrackers, selectedInactive] : activeTrackers;
  const trackerId = values.trackerId || activeTrackers[0]?.id || "";
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { result, checking, check, reset } = useDuplicateCheck(repoId);
  const checkingLock = useRef(false);
  const creatingLock = useRef(false);
  const pendingPayload = useRef<IssueFormPayload | null>(null);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const updateValue = (key: keyof Omit<IssueFormValues, "status">, value: string) => {
    setValues((current) => ({ ...current, [key]: value }));
    reset();
  };
  const buildPayload = (): IssueFormPayload => ({
    trackerId,
    priority: values.priority,
    // Keep the historical team when only unrelated fields are edited.
    ...(teamId !== (initialValues?.teamId ?? "") || !issueId ? { teamId: teamId || null } : {}),
    title: values.title.trim(),
    body: initialValues ? values.body.trim() : values.body.trim() || undefined,
    assigneeId: values.assigneeId || null,
    startDate: values.startDate || null,
    endDate: values.endDate || null,
    estimateMinutes: values.estimateHours === "" ? null : Number(values.estimateHours) * 60,
    parentId: values.parentId || null,
    ...(properties ? {} : { status: values.status }),
    ...(issueId && canUpdateProgress && progressChanged
      ? { progress: Number(values.progress) }
      : {}),
  });

  const submit = async (payload = buildPayload()) => {
    if (!active.current || creatingLock.current) return;
    creatingLock.current = true;
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(payload);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
      creatingLock.current = false;
    }
  };
  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (
      checkingLock.current ||
      creatingLock.current ||
      checking ||
      submitting ||
      (checkDuplicate && result?.isDuplicate && result.candidates.length)
    )
      return;
    if (waitingForTeam) return;
    if (!values.title.trim()) {
      setError("issues.pleaseEnterATitle");
      return;
    }
    if (!trackerId || !trackerOptions.some((tracker) => tracker.id === trackerId)) {
      setError("issues.selectAnActiveTracker");
      return;
    }
    if (values.startDate && values.endDate && values.startDate > values.endDate) {
      setError("issues.endDateMustBeOnOrAfter");
      return;
    }
    const estimate = Number(values.estimateHours) * 60;
    if (
      values.estimateHours !== "" &&
      (!Number.isSafeInteger(estimate) || estimate < 0 || estimate % 30 !== 0)
    ) {
      setError("issues.estimateMustBeNonnegativeInHalfHour");
      return;
    }
    setError(null);
    const payload = buildPayload();
    checkingLock.current = true;
    try {
      if (checkDuplicate) {
        const duplicateResult = await check({ title: payload.title, body: payload.body });
        if (!active.current) return;
        if (duplicateResult?.isDuplicate && duplicateResult.candidates.length) {
          pendingPayload.current = payload;
          return;
        }
      }
      await submit(payload);
    } finally {
      checkingLock.current = false;
    }
  };
  const duplicates = checkDuplicate && result?.isDuplicate ? result.candidates : [];
  const assigneeOptions = [
    {
      value: "",
      label: t("issues.unassigned2"),
      icon: <UserRound className="h-4 w-4 text-muted-foreground" />,
    },
    ...(values.assigneeId && !assignees.some((person) => person.id === values.assigneeId)
      ? [
          {
            value: values.assigneeId,
            label: t("issues.unavailable", {
              value0: initialAssignee?.login ?? "issues.currentAssignee",
            }),
            icon: initialAssignee ? (
              <Avatar src={initialAssignee.avatarUrl} alt="" size={20} />
            ) : undefined,
            disabled: true,
          },
        ]
      : []),
    ...assignees.map((person) => ({
      value: person.id,
      label: person.login,
      icon: <Avatar src={person.avatarUrl ?? ""} alt="" size={20} />,
    })),
  ];
  const dialog = layout === "dialog";
  const controlAppearance = dialog ? "pill" : "subtle";
  const controlLabelLayout = "vertical";
  const [estimateOpen, setEstimateOpen] = useState(false);
  const descriptionField = (
    <Textarea
      name="body"
      label={dialog ? undefined : t("common.description")}
      aria-label={t("common.description")}
      labelLayout={controlLabelLayout}
      rows={layout === "page" ? 7 : 4}
      maxLength={65000}
      className={
        layout === "page"
          ? "min-h-32 resize-y border-0 bg-transparent px-0 leading-7 shadow-none focus-visible:bg-muted/20 focus-visible:ring-0"
          : "min-h-36 resize-y border-0 bg-transparent px-0 leading-6 shadow-none focus-visible:bg-muted/20 focus-visible:ring-0"
      }
      placeholder={t("common.addADescription")}
      value={values.body}
      onChange={(event) => updateValue("body", event.target.value)}
    />
  );
  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <fieldset
        disabled={checking || submitting || duplicates.length > 0}
        className="min-w-0 space-y-5 disabled:opacity-70"
      >
        <Input
          name="title"
          aria-label={t("issues.title")}
          labelLayout={controlLabelLayout}
          required
          maxLength={256}
          placeholder={t("issues.issueTitle")}
          value={values.title}
          className={
            dialog
              ? "h-12 border-0 bg-transparent px-0 text-xl font-semibold shadow-none placeholder:text-muted-foreground/70 focus-visible:bg-muted/20 focus-visible:ring-0"
              : "h-14 border-0 bg-transparent px-0 text-2xl font-semibold shadow-none focus-visible:bg-muted/20 focus-visible:ring-0"
          }
          autoFocus={dialog}
          onChange={(event) => updateValue("title", event.target.value)}
        />
        {dialog && descriptionField}
        <section
          aria-label={t("issues.issueProperties")}
          className={
            dialog
              ? "space-y-3"
              : "py-1 [&_label]:px-2 [&_label]:text-xs [&_label]:font-normal [&_label]:text-muted-foreground"
          }
        >
          <div
            className={
              dialog
                ? "flex min-w-0 flex-wrap items-center gap-2"
                : "grid min-w-0 items-start gap-x-8 gap-y-4 sm:grid-cols-2 xl:grid-cols-3"
            }
          >
            {properties}
            {!properties && (
              <Select
                label={t("common.status")}
                labelLayout={controlLabelLayout}
                appearance={controlAppearance}
                value={values.status}
                options={BOARD_COLUMNS.map((column) => ({
                  value: column.status,
                  label: column.title,
                  icon: (
                    <span
                      aria-hidden="true"
                      className={`block size-2 shrink-0 rounded-full ${STATUS_STYLES[column.status].dot}`}
                    />
                  ),
                }))}
                onChange={(value) => {
                  const status = BOARD_COLUMNS.find((column) => column.status === value)?.status;
                  if (status) setValues((current) => ({ ...current, status }));
                }}
              />
            )}
            <Select
              label="Tracker"
              labelLayout={controlLabelLayout}
              appearance={controlAppearance}
              aria-label="Tracker"
              placeholder={
                trackerState?.loading ? t("issues.loadingTrackers") : t("issues.selectTracker")
              }
              options={trackerOptions.map((tracker) => ({
                value: tracker.id,
                label: tracker.name + (tracker.isActive ? "" : t("issues.disabled")),
                icon: <TrackerIcon tracker={tracker} />,
                description:
                  tracker.prefix +
                  " · " +
                  (tracker.isActive ? t("common.active") : t("common.disabled2")),
                disabled: !tracker.isActive,
              }))}
              value={trackerId}
              disabled={!trackerOptions.length || trackerState?.loading}
              onChange={(value) => setValues((current) => ({ ...current, trackerId: value }))}
            />
            <Select
              label={t("issues.assignee")}
              labelLayout={controlLabelLayout}
              appearance={controlAppearance}
              aria-label={t("issues.assignee")}
              options={assigneeOptions}
              value={values.assigneeId}
              onChange={(value) => {
                setValues((current) => ({ ...current, assigneeId: value }));
                if (!issueId) setAutomaticTeam(true);
                reset();
              }}
              disabled={assigneesLoading}
              placeholder={assigneesLoading ? t("issues.loadingMembers") : t("issues.unassigned2")}
            />
            <Select
              label="Team"
              labelLayout={controlLabelLayout}
              appearance={controlAppearance}
              value={teamId}
              disabled={teams?.loading || !!teams?.error}
              options={[
                { value: "", label: t("issues.noTeam") },
                ...(teams?.data ?? []).map((team) => ({ value: team.id, label: team.name })),
                ...(teamId && !teams?.data.some((team) => team.id === teamId)
                  ? [{ value: teamId, label: t("issues.currentTeamUnavailable"), disabled: true }]
                  : []),
              ]}
              onChange={(value) => {
                setAutomaticTeam(false);
                updateValue("teamId", value);
              }}
            />
            <Select
              label={t("common.parentIssue2")}
              labelLayout={controlLabelLayout}
              appearance={controlAppearance}
              value={values.parentId}
              disabled={issueState?.loading}
              options={[
                {
                  value: "",
                  label: dialog ? t("common.parentIssue2") : t("issues.noParentIssue"),
                  icon: dialog ? (
                    <GitBranch className="size-3.5 text-muted-foreground" />
                  ) : undefined,
                },
                ...parentOptions.map((item) => ({
                  value: item.id,
                  label: item.issueCode + " · " + item.title,
                  icon: dialog ? (
                    <GitBranch className="size-3.5 text-muted-foreground" />
                  ) : undefined,
                })),
                ...(values.parentId && !parentOptions.some((item) => item.id === values.parentId)
                  ? [{ value: values.parentId, label: values.parentId }]
                  : []),
              ]}
              onChange={(value) => updateValue("parentId", value)}
            />
            <DatePicker
              name="startDate"
              placeholder={dialog ? t("common.start") : undefined}
              label={t("issues.startDate")}
              labelLayout={controlLabelLayout}
              appearance={controlAppearance}
              value={values.startDate}
              max={values.endDate || undefined}
              onChange={(value) => updateValue("startDate", value)}
            />
            {issueId && (
              <IssueProgressSlider
                value={
                  progressChanged
                    ? Number(values.progress)
                    : Number(initialValues?.progress ?? 0)
                }
                canUpdate={canUpdateProgress}
                disabled={checking || submitting}
                onChange={(progress) => {
                  updateValue("progress", String(progress));
                  setProgressChanged(true);
                }}
              />
            )}
            <DatePicker
              name="endDate"
              placeholder={dialog ? t("common.end") : undefined}
              label={t("issues.endDate")}
              labelLayout={controlLabelLayout}
              appearance={controlAppearance}
              value={values.endDate}
              min={values.startDate || undefined}
              onChange={(value) => updateValue("endDate", value)}
            />
            {dialog ? (
              <Popover open={estimateOpen} onOpenChange={setEstimateOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="secondary"
                    size="sm"
                    aria-label={t("issues.estimateHours")}
                    className="h-8 max-w-full rounded-full bg-muted/30 px-3 text-xs font-normal"
                  >
                    <Clock3 className="size-3.5 text-muted-foreground" />
                    {values.estimateHours === ""
                      ? t("common.estimate")
                      : values.estimateHours + t("issues.hours")}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-64 space-y-3" aria-label={t("issues.estimateHours")}>
                  <Input
                    name="estimateHours"
                    label={t("common.estimateHours")}
                    type="number"
                    min={0}
                    step={0.5}
                    value={values.estimateHours}
                    placeholder="---"
                    disabled={checking || submitting}
                    onChange={(event) => updateValue("estimateHours", event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        setEstimateOpen(false);
                      }
                    }}
                  />
                  <p className="text-xs text-muted-foreground">
                    {t("issues.enterHoursInHalfHourIncrements")}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {[0.5, 1, 2, 4, 8].map((hours) => (
                      <Button
                        key={hours}
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          updateValue("estimateHours", String(hours));
                          setEstimateOpen(false);
                        }}
                      >
                        {hours}h
                      </Button>
                    ))}
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={checking || submitting || values.estimateHours === ""}
                    onClick={() => {
                      updateValue("estimateHours", "");
                      setEstimateOpen(false);
                    }}
                  >
                    {t("issues.clearEstimate")}
                  </Button>
                </PopoverContent>
              </Popover>
            ) : (
              <Input
                name="estimateHours"
                label={t("common.estimateHours")}
                labelLayout={controlLabelLayout}
                type="number"
                min={0}
                step={0.5}
                value={values.estimateHours}
                placeholder="---"
                className="h-9 border-0 bg-transparent px-2 shadow-none hover:bg-accent/50"
                onChange={(event) => updateValue("estimateHours", event.target.value)}
              />
            )}
            <div className="space-y-1.5">
              <Select
                label={t("issues.priority")}
                labelLayout={controlLabelLayout}
                appearance={controlAppearance}
                aria-label={t("issues.priority")}
                value={values.priority}
                disabled={checking || submitting}
                options={ISSUE_PRIORITIES.map((priority) => ({
                  value: priority,
                  label: t(`issues.priority_${priority}`),
                  icon: <PriorityIcon priority={priority} />,
                }))}
                onChange={(value) => {
                  const priority = ISSUE_PRIORITIES.find((item) => item === value);
                  if (priority) setValues((current) => ({ ...current, priority }));
                }}
              />
            </div>
          </div>
          {assigneesError && (
            <p role="alert" className="mt-2 text-sm text-destructive">
              {t(assigneesError)}
            </p>
          )}
          {teams?.error && (
            <p role="alert" className="mt-2 text-sm text-destructive">
              {t(teams.error)}{" "}
              <button type="button" className="underline" onClick={() => void loadTeams(repoId)}>
                {t("common.retry")}
              </button>
            </p>
          )}
          {issueState?.error && (
            <p role="alert" className="mt-2 text-sm text-destructive">
              {t(issueState.error)}
            </p>
          )}
        </section>
        {!dialog && descriptionField}
      </fieldset>
      {duplicates.length > 0 && (
        <DuplicateWarning
          candidates={duplicates}
          submitting={submitting}
          error={error ? t(error) : undefined}
          onConfirm={() =>
            pendingPayload.current ? submit(pendingPayload.current) : Promise.resolve()
          }
          onBack={() => {
            if (!creatingLock.current) {
              pendingPayload.current = null;
              setError(null);
              reset();
            }
          }}
        />
      )}
      {error && !duplicates.length && (
        <p role="alert" className="text-sm text-destructive">
          {t(error)}
        </p>
      )}
      {trackerState?.error && <p role="alert">{t(trackerState.error)}</p>}
      {trackerState?.loaded && !activeTrackers.length && (
        <p role="status">{t("issues.noActiveTrackersAskTheOwnerTo")}</p>
      )}
      <div className="flex justify-end gap-2 border-t pt-4">
        <Button variant="secondary" disabled={checking || submitting} onClick={onCancel}>
          {t("common.cancel")}
        </Button>
        <Button
          type="submit"
          disabled={
            waitingForTeam ||
            checking ||
            submitting ||
            duplicates.length > 0 ||
            !trackerId ||
            !trackerOptions.some((tracker) => tracker.id === trackerId)
          }
          loading={checking || submitting}
        >
          {checking ? t("issues.checkingForDuplicates") : submitLabel}
        </Button>
      </div>
    </form>
  );
}
