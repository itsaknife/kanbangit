"use client";
import { DatePicker, Select } from "@/components/ui";
import { useTranslation } from "@/providers/LanguageProvider";
import type { SummaryRange } from "@/types/ai.types";
import { summaryPresetRange, type SummaryPreset } from "@/utils/summaryPeriod";

export function SummaryPeriodPicker({
  preset,
  range,
  disabled,
  onChange,
}: {
  preset: SummaryPreset;
  range: SummaryRange;
  disabled: boolean;
  onChange: (preset: SummaryPreset, range: SummaryRange) => void;
}) {
  const t = useTranslation();
  return (
    <fieldset disabled={disabled} className="flex min-w-0 flex-wrap items-end gap-2">
      <div className="w-40">
        <Select
          aria-label={t("ai.reportPeriod")}
          value={preset}
          disabled={disabled}
          options={(["week", "lastWeek", "month", "custom"] as const).map((value) => ({
            value,
            label: t(`ai.period_${value}`),
          }))}
          onChange={(value) => {
            const next = value as SummaryPreset;
            onChange(next, next === "custom" ? range : summaryPresetRange(next));
          }}
        />
      </div>
      {preset === "custom" && (
        <>
          <div className="w-40">
            <DatePicker
              label={t("dashboard.from")}
              value={range.from}
              disabled={disabled}
              max={range.to || undefined}
              onChange={(from) => onChange(preset, { ...range, from })}
            />
          </div>
          <div className="w-40">
            <DatePicker
              label={t("dashboard.to")}
              value={range.to}
              disabled={disabled}
              min={range.from || undefined}
              onChange={(to) => onChange(preset, { ...range, to })}
            />
          </div>
        </>
      )}
    </fieldset>
  );
}
