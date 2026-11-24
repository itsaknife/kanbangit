"use client";
import { useState } from "react";
import { Button, DatePicker, Select } from "@/components/ui";
import { useTranslation } from "@/providers/LanguageProvider";
export function DashboardFilters({
  period,
  from,
  to,
  onChange,
}: {
  period: string;
  from?: string;
  to?: string;
  onChange: (period: string, from?: string, to?: string) => void;
}) {
  const t = useTranslation();
  const [custom, setCustom] = useState(period === "custom");
  const [start, setStart] = useState(from ?? ""),
    [end, setEnd] = useState(to ?? "");
  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="w-36">
        <Select
          aria-label={t("dashboard.period")}
          value={custom ? "custom" : period}
          className="h-10 text-xs"
          onChange={(value) => {
            setCustom(value === "custom");
            if (value !== "custom") onChange(value);
          }}
          options={["all", "week", "month", "custom"].map((value) => ({
            value,
            label: t(`dashboard.${value}`),
          }))}
        />
      </div>
      {custom && (
        <>
          <div className="w-40">
            <DatePicker
              label={t("dashboard.from")}
              value={start}
              onChange={setStart}
              max={end || undefined}
            />
          </div>
          <div className="w-40">
            <DatePicker
              label={t("dashboard.to")}
              value={end}
              onChange={setEnd}
              min={start || undefined}
            />
          </div>
          <Button
            size="md"
            className="h-10 shrink-0"
            disabled={!start || !end || start > end}
            onClick={() => onChange("custom", start, end)}
          >
            {t("dashboard.apply")}
          </Button>
        </>
      )}
    </div>
  );
}
