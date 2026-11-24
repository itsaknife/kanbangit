"use client";
import { useTranslation } from "@/providers/LanguageProvider";
import { useState } from "react";
import { SummaryPeriodPicker } from "./SummaryPeriodPicker";
import { summaryPresetRange, validSummaryRange, type SummaryPreset } from "@/utils/summaryPeriod";

import { Button, Card, ErrorMessage, Spinner } from "@/components/ui";
import { useRepoId, useRepository, useWeeklySummary } from "@/hooks";
import { formatDateRange, formatDateTime, getErrorMessage } from "@/utils";

/** Saved Project progress report; changing the draft period never changes its metadata. */
export function WeeklySummaryPanel() {
  const t = useTranslation();
  const repoId = useRepoId();
  const { summary, loading, error, generating, generateError, generate } = useWeeklySummary(repoId);
  const { repository } = useRepository(repoId);
  const canGenerate = repository?.canManage ?? false;
  const [preset, setPreset] = useState<SummaryPreset>("week");
  const [range, setRange] = useState(() => summaryPresetRange("week"));
  const validRange = validSummaryRange(range);

  let body;
  if (loading) {
    body = <Spinner />;
  } else if (error) {
    body = <ErrorMessage message={getErrorMessage(error)} />;
  } else if (summary) {
    body = <p className="whitespace-pre-wrap text-sm leading-6">{summary.content}</p>;
  } else {
    body = (
      <p className="text-sm text-zinc-500">
        {canGenerate
          ? t("ai.noReportsYetSelectGenerateReportTo")
          : t("ai.noReportsYetTheProjectOwnerCan")}
      </p>
    );
  }

  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold">{t("ai.aiProgressReport")}</h3>
          {summary && (
            <p className="text-xs text-zinc-500">
              {formatDateRange(summary.from ?? summary.weekStart, summary.to ?? summary.weekEnd)}{" "}
              {t("ai.created")} {formatDateTime(summary.createdAt)}
            </p>
          )}
        </div>
      </div>
      {canGenerate && (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <SummaryPeriodPicker
            preset={preset}
            range={range}
            disabled={generating}
            onChange={(next, dates) => {
              setPreset(next);
              setRange(dates);
            }}
          />
          <Button
            loading={generating}
            disabled={!validRange || loading}
            onClick={() => generate(range)}
          >
            {t("ai.generateReport")}
          </Button>
        </div>
      )}
      {canGenerate && !validRange && (
        <p role="alert" className="text-xs text-destructive">
          {t("ai.invalidPeriod")}
        </p>
      )}

      {body}
      {generateError && <ErrorMessage message={generateError} />}
    </Card>
  );
}
