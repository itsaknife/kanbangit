"use client";
import Link from "next/link";
import { useTranslation } from "@/providers/LanguageProvider";
import { useRepoId } from "@/hooks";
import { ROUTES, STATUS_TITLES } from "@/constants";
import { formatDate } from "@/utils";
import type { DashboardIssue } from "@/types";
export function DashboardIssueList({ issues }: { issues: DashboardIssue[] }) {
  const t = useTranslation(),
    id = useRepoId();
  if (!issues.length)
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">{t("dashboard.noIssues")}</p>
    );
  return (
    <div className="max-h-80 divide-y overflow-y-auto">
      {issues.map((issue) => (
        <Link
          key={issue.id}
          href={ROUTES.issueDetail(id, issue.id)}
          className="flex items-center gap-3 py-3 text-sm hover:bg-muted/30"
        >
          <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
            {issue.issueCode}
          </span>
          <span className="min-w-0 flex-1 truncate">{issue.title}</span>
          <span className="hidden text-xs text-muted-foreground sm:block">
            {t(STATUS_TITLES[issue.status])}
          </span>
          {issue.endDate && (
            <span className="shrink-0 text-xs text-muted-foreground">
              {formatDate(issue.endDate)}
            </span>
          )}
        </Link>
      ))}
    </div>
  );
}
