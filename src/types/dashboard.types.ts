import type { IssueStatus } from "./issue.types";
export type DashboardQuery = Partial<
  Record<
    "period" | "from" | "to" | "progressPeriod" | "progressFrom" | "progressTo" | "groupBy",
    string
  >
>;
export interface StatusCount {
  status: IssueStatus;
  count: number;
  percentage: number;
}
export interface MemberWorkload {
  id: string | null;
  name: string;
  isActive: boolean;
  total: number;
  statuses: StatusCount[];
}
export interface MemberLoggedTime {
  id: string;
  name: string;
  isActive: boolean;
  totalMinutes: number;
}
export interface LoggedTimeByMember {
  timezone: string;
  range: { from: string | null; to: string | null };
  members: MemberLoggedTime[];
}
export interface DashboardIssue {
  id: string;
  issueCode: string;
  title: string;
  status: IssueStatus;
  endDate: string | null;
}
export interface ProgressMetrics {
  total: number;
  completed: number;
  percentage: number;
  series: {
    date: string;
    total: number;
    completed: number | null;
    percentage: number | null;
    unknown: number;
  }[];
  historyIncomplete: boolean;
}
interface Base {
  timezone: string;
  progress: ProgressMetrics;
  personalProgress: ProgressMetrics;
  time: { totalMinutes: number; daily: { date: string; minutes: number }[] };
  deadlines: { upcoming: DashboardIssue[]; overdue: DashboardIssue[] };
}
export type DashboardStats = Base &
  (
    | { role: "MEMBER"; myIssues: DashboardIssue[]; statuses: StatusCount[] }
    | {
        role: "OWNER";
        workload: MemberWorkload[];
        unassigned: MemberWorkload;
        trackers: {
          counters: {
            total: number;
            open: number;
            completed: number;
            unassigned: number;
            canceled: number;
          };
          statuses: StatusCount[];
          byTracker: {
            id: string;
            name: string;
            color: string;
            count: number;
            percentage: number;
          }[];
        };
      }
  );
