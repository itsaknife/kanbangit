import { ApiError } from "@/services/http";

export function assistantErrorKey(error: unknown): string {
  if (!(error instanceof ApiError)) return "ai.assistant_error_unavailable";
  switch (error.status) {
    case 400:
      return "ai.assistant_error_request";
    case 401:
    case 403:
      return "ai.assistant_error_access";
    case 404:
      return "ai.assistant_error_missing";
    case 409:
      return "ai.assistant_error_conflict";
    case 429:
      return "ai.assistant_error_limit";
    default:
      return "ai.assistant_error_unavailable";
  }
}
