"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, SkipForward, X } from "lucide-react";
import { Button, Input, Select, Textarea } from "@/components/ui";
import { useTrackersStore } from "@/stores/trackers.store";
import { useTranslation } from "@/providers/LanguageProvider";

interface AssistantCreateIssueWizardProps {
  projectId: string;
  language: string;
  onSubmit: (message: string) => void;
  onCancel: () => void;
}

const PRIORITIES = ["low", "normal", "high", "urgent", "immediate"] as const;

export function AssistantCreateIssueWizard({
  projectId,
  language,
  onSubmit,
  onCancel,
}: AssistantCreateIssueWizardProps) {
  const t = useTranslation();
  const [step, setStep] = useState(0);
  const [title, setTitle] = useState("");
  const [trackerId, setTrackerId] = useState("");
  const [body, setBody] = useState("");
  const [priority, setPriority] = useState("");
  const trackerState = useTrackersStore((state) => state.byRepository[projectId]);
  const fetchTrackers = useTrackersStore((state) => state.fetch);
  const trackers = (trackerState?.items ?? [])
    .filter((tracker) => tracker.isActive)
    .sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name));
  const tracker = trackers.find((item) => item.id === trackerId);
  const requiredFieldsReady = Boolean(title.trim() && tracker);

  useEffect(() => {
    void fetchTrackers(projectId);
  }, [fetchTrackers, projectId]);

  const submit = () => {
    if (!requiredFieldsReady || !tracker) return;
    const vi = language.toLowerCase().startsWith("vi");
    const lines = [
      vi
        ? "Hãy tạo một Issue trong Project hiện tại bằng công cụ create_issue. Dùng chính xác các thông tin sau:"
        : "Create an issue in the current project using the create_issue tool with exactly these details:",
      `${t("ai.assistant_field_title")}: ${title.trim()}`,
      `${t("ai.assistant_field_trackerId")}: ${tracker.name}`,
      body.trim() ? `${t("ai.assistant_field_body")}: ${body.trim()}` : "",
      priority ? `${t("ai.assistant_field_priority")}: ${t(`issues.priority_${priority}`)}` : "",
    ].filter(Boolean);
    onSubmit(lines.join("\n"));
  };

  const continueStep = () => {
    if (step === 0 && !title.trim()) return;
    if (step === 1 && !tracker) return;
    if (step < 3) setStep(step + 1);
    else submit();
  };

  const skipStep = () => {
    if (!requiredFieldsReady) return;
    if (step < 3) setStep(step + 1);
    else submit();
  };

  const stepPrompts = [
    "ai.assistant_create_title_question",
    "ai.assistant_create_tracker_question",
    "ai.assistant_create_description_question",
    "ai.assistant_create_priority_question",
  ];

  return (
    <section
      className="mr-5 space-y-3 rounded-xl border bg-card p-3 text-sm"
      aria-label={t("ai.assistant_create_title")}
      aria-live="polite"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-medium">{t(stepPrompts[step])}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("ai.assistant_create_step", {
              current: step + 1,
              total: 4,
            })}
          </p>
        </div>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label={t("common.close")}
          onClick={onCancel}
        >
          <X className="size-4" />
        </Button>
      </div>

      {step === 0 && (
        <Input
          autoFocus
          maxLength={200}
          label="ai.assistant_field_title"
          value={title}
          placeholder="ai.assistant_create_title_placeholder"
          onChange={(event) => setTitle(event.target.value)}
        />
      )}
      {step === 1 && (
        <>
          {trackerState?.error ? (
            <div className="space-y-2" role="alert">
              <p className="text-sm text-destructive">
                {t("ai.assistant_create_tracker_load_failed")}
              </p>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => void fetchTrackers(projectId, true)}
              >
                {t("common.retry")}
              </Button>
            </div>
          ) : !trackerState?.loaded || trackerState.loading ? (
            <p role="status" className="text-sm text-muted-foreground">
              {t("issues.loadingTrackers")}
            </p>
          ) : trackers.length === 0 ? (
            <p role="alert" className="text-sm text-destructive">
              {t("issues.noActiveTrackersAskTheOwnerTo")}
            </p>
          ) : (
            <Select
              label="ai.assistant_field_trackerId"
              placeholder="issues.selectTracker"
              options={trackers.map((item) => ({ value: item.id, label: item.name }))}
              value={trackerId}
              onChange={setTrackerId}
            />
          )}
        </>
      )}
      {step === 2 && (
        <Textarea
          autoFocus
          maxLength={4000}
          rows={4}
          label="ai.assistant_field_body"
          placeholder={t("ai.assistant_create_description_placeholder")}
          value={body}
          onChange={(event) => setBody(event.target.value)}
        />
      )}
      {step === 3 && (
        <Select
          label="ai.assistant_field_priority"
          placeholder="ai.assistant_create_priority_placeholder"
          options={PRIORITIES.map((value) => ({
            value,
            label: `issues.priority_${value}`,
          }))}
          value={priority}
          onChange={setPriority}
        />
      )}

      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
          {t("common.cancel")}
        </Button>
        {step > 0 && (
          <Button type="button" size="sm" variant="secondary" onClick={() => setStep(step - 1)}>
            <ArrowLeft className="size-3.5" />
            {t("ai.assistant_create_back")}
          </Button>
        )}
        {requiredFieldsReady && step >= 2 && (
          <Button type="button" size="sm" variant="secondary" onClick={skipStep}>
            <SkipForward className="size-3.5" />
            {t("ai.assistant_create_skip")}
          </Button>
        )}
        <Button
          type="button"
          size="sm"
          disabled={
            (step === 0 && !title.trim()) || (step === 1 && (!tracker || trackerState?.loading))
          }
          onClick={continueStep}
        >
          {t(step === 3 ? "ai.assistant_create_finish" : "ai.assistant_create_continue")}
          {step < 3 && <ArrowRight className="size-3.5" />}
        </Button>
      </div>
    </section>
  );
}
