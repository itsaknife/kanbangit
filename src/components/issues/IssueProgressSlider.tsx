"use client";

import { useTranslation } from "@/providers/LanguageProvider";

interface IssueProgressSliderProps {
  value: number;
  onChange: (value: number) => void;
  canUpdate: boolean;
  disabled?: boolean;
}

/** Controlled Issue Detail field; changes are submitted with the regular issue form. */
export function IssueProgressSlider({
  value,
  onChange,
  canUpdate,
  disabled = false,
}: IssueProgressSliderProps) {
  const t = useTranslation();

  return (
    <div className="min-w-0 space-y-2">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-muted-foreground">{t("issues.progress")}</span>
        <output className="min-w-10 text-right text-sm font-medium tabular-nums" aria-live="polite">
          {value}%
        </output>
      </div>
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={value}
        aria-label={t("issues.progress")}
        aria-valuetext={`${value}%`}
        disabled={!canUpdate || disabled}
        onChange={(event) => onChange(Number(event.currentTarget.value))}
        className="h-2 w-full cursor-pointer accent-primary disabled:cursor-not-allowed disabled:opacity-50"
      />
    </div>
  );
}
