import type { SummaryRange } from "@/types/ai.types";

export type SummaryPreset = "week" | "lastWeek" | "month" | "custom";
const DAY = 86400000;

/** Calendar arithmetic in Vietnam time, independent of the browser timezone. */
export function summaryPresetRange(
  preset: Exclude<SummaryPreset, "custom">,
  now = Date.now(),
): SummaryRange {
  const local = new Date(now + 7 * 3600000);
  const today = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  const monday = today - ((local.getUTCDay() + 6) % 7) * DAY;
  const from =
    preset === "month"
      ? Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1)
      : monday - (preset === "lastWeek" ? 7 * DAY : 0);
  const to =
    preset === "month"
      ? Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + 1, 0)
      : from + 6 * DAY;
  return {
    from: new Date(from).toISOString().slice(0, 10),
    to: new Date(to).toISOString().slice(0, 10),
  };
}

export function validSummaryRange(range: SummaryRange, now = Date.now()) {
  const dates = [range.from, range.to].map((v) => Date.parse(v + "T00:00:00Z"));
  return (
    [range.from, range.to].every(
      (v, i) => Number.isFinite(dates[i]) && new Date(dates[i]).toISOString().slice(0, 10) === v,
    ) &&
    range.from <= new Date(now + 7 * 3600000).toISOString().slice(0, 10) &&
    dates[1] >= dates[0] &&
    dates[1] - dates[0] < 366 * DAY
  );
}
