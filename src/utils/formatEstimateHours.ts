import { translate } from "./translate";
export function formatEstimateHours(minutes: number | null, language: "vi" | "en" = "vi"): string {
  return minutes === null
    ? translate("worklogs.text", language)
    : translate("common.h", language, { value0: minutes / 60 });
}
