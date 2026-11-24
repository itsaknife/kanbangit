"use client";
import { useTranslation, useLanguage } from "@/providers/LanguageProvider";
import { useState } from "react";
import { Button, DateTimePicker, Select, Textarea } from "@/components/ui";
import type { RepositoryMember } from "@/types/repository.types";
import type { Worklog, WorklogPayload } from "@/types/collaboration.types";
import {
  formatDuration,
  validateWorklogInput,
  vietnamDateTimeInput,
  worklogInputMinutes,
} from "@/utils/worklog";
import { getErrorMessage } from "@/utils";
export function WorklogForm({
  worklog,
  members,
  canManage,
  currentMemberId,
  busy,
  onSave,
  onCancel,
}: {
  worklog?: Worklog;
  members: RepositoryMember[];
  canManage: boolean;
  currentMemberId: string;
  busy: boolean;
  onSave: (body: WorklogPayload) => Promise<void>;
  onCancel: () => void;
}) {
  const t = useTranslation();
  const { language } = useLanguage();
  const [start, setStart] = useState(worklog ? vietnamDateTimeInput(worklog.startAt) : "");
  const [end, setEnd] = useState(worklog ? vietnamDateTimeInput(worklog.endAt) : "");
  const [description, setDescription] = useState(worklog?.description ?? "");
  const [memberId, setMemberId] = useState(worklog?.memberId ?? currentMemberId);
  const [error, setError] = useState<string | null>(null);
  const duration = worklogInputMinutes(start, end) ?? 0;
  return (
    <form
      className="space-y-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        try {
          await onSave({
            ...validateWorklogInput(start, end),
            description,
            ...(!worklog && canManage ? { memberId } : {}),
          });
        } catch (err) {
          setError(getErrorMessage(err));
        }
      }}
    >
      {worklog ? (
        <p className="text-sm">
          {t("worklogs.loggedBy")}
          <strong>{worklog.member.name}</strong>
        </p>
      ) : (
        canManage && (
          <Select
            label={t("worklogs.loggedBy2")}
            value={memberId}
            onChange={setMemberId}
            options={members
              .filter((m) => m.isActive)
              .map((m) => ({ value: m.id, label: m.login }))}
          />
        )
      )}
      <div className="grid items-end gap-4 sm:grid-cols-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_10rem]">
        <DateTimePicker
          id="worklog-start"
          label={t("common.start")}
          required
          value={start}
          max={vietnamDateTimeInput(new Date().toISOString())}
          onChange={setStart}
        />
        <DateTimePicker
          id="worklog-end"
          label={t("common.end")}
          required
          value={end}
          max={vietnamDateTimeInput(new Date().toISOString())}
          onChange={setEnd}
        />
        <div className="min-w-0 space-y-1.5 sm:col-span-2 md:col-span-1">
          <p className="text-sm font-medium">{t("worklogs.calculatedDuration")}</p>
          <output
            htmlFor="worklog-start worklog-end"
            aria-live="polite"
            className="flex h-10 items-center rounded-md border bg-muted/30 px-3 text-sm font-medium tabular-nums"
          >
            {Number.isFinite(duration) && duration > 0 ? formatDuration(duration, language) : "—"}
          </output>
        </div>
      </div>
      <Textarea
        id="worklog-description"
        label={t("worklogs.workDescription")}
        rows={3}
        maxLength={10000}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder={t("worklogs.whatDidYouWorkOn")}
      />
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {t(error)}
        </p>
      )}
      <div className="flex justify-end gap-2 border-t pt-4">
        <Button variant="secondary" onClick={onCancel} disabled={busy}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" loading={busy}>
          {worklog ? t("common.saveChanges") : t("worklogs.logTime")}
        </Button>
      </div>
    </form>
  );
}
