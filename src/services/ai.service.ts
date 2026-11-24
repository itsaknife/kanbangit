import type {
  DuplicateCheckPayload,
  DuplicateCheckResult,
  WeeklySummary,
  SummaryRange,
} from "@/types";
import { http } from "./http";

export const aiService = {
  /** Báo cáo gần nhất cùng khoảng ngày đã lưu; 404 nếu chưa có. Đường dẫn legacy giữ tương thích. */
  getLatestSummary: (repoId: string) =>
    http.get<WeeklySummary>(`/projects/${repoId}/ai/weekly-summary`),

  /** Yêu cầu LLM tạo báo cáo tiến độ mới. */
  generateSummary: (repoId: string, range?: SummaryRange) =>
    http.post<WeeklySummary>(`/projects/${repoId}/ai/weekly-summary`, range ?? {}),

  /** Kiểm tra issue sắp tạo có trùng với issue cũ không (embedding lọc, LLM xác nhận). */
  checkDuplicate: (repoId: string, payload: DuplicateCheckPayload) =>
    http.post<DuplicateCheckResult>(`/projects/${repoId}/ai/duplicate-check`, payload),
};
