export interface SummaryRange {
  from: string;
  to: string;
}

export interface WeeklySummary {
  id: string;
  from: string;
  to: string;
  weekStart: string;
  weekEnd: string;
  /** Đoạn báo cáo do LLM viết. */
  content: string;
  createdAt: string;
}

export interface DuplicateCheckPayload {
  title: string;
  body?: string;
}

export interface DuplicateCandidate {
  issueId: string;
  issueNumber: number | null;
  title: string;
  /** Lý do LLM cho rằng hai issue có thể trùng nhau. */
  reason: string;
  similarity?: number;
}

export interface DuplicateCheckResult {
  skipped?: boolean;
  reason?: "DISABLED";
  isDuplicate: boolean;
  candidates: DuplicateCandidate[];
}
