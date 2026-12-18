"use client";
import { Tooltip } from "@/components/ui/Tooltip";
import { useTranslation } from "@/providers/LanguageProvider";

import Link from "next/link";
import { Badge } from "@/components/ui";
import { CalendarDays } from "lucide-react";
import { ROUTES, STATUS_STYLES, STATUS_TITLES } from "@/constants";
import type { Issue } from "@/types";
import { cn, formatDate } from "@/utils";
import { AssigneeAvatars } from "./AssigneeAvatars";
import { IssueTracker } from "./IssueTracker";
import { IssuePriority } from "./IssuePriority";
import { IssueProgressIndicator } from "./IssueProgressIndicator";

interface IssueItemProps {
  issue: Issue;
  repoId: string;
}

export function IssueItem({ issue, repoId }: IssueItemProps) {
  const t = useTranslation();
  return (
    <div className="px-3 py-3 transition-colors hover:bg-accent/40 sm:px-4">
      <Link
        href={ROUTES.issueDetail(repoId, issue.id)}
        className="group flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex-nowrap"
      >
        <Tooltip content={issue.issueCode}>
          <span className="w-20 shrink-0 truncate font-mono text-xs text-muted-foreground">
            {issue.issueCode}
          </span>
        </Tooltip>
        <div className="min-w-0 flex-1 basis-1/2 sm:basis-auto">
          <Tooltip content={issue.title}>
            <span className="block truncate text-sm font-medium group-hover:text-primary">
              {issue.title}
            </span>
          </Tooltip>
        </div>
        <div className="flex basis-full flex-wrap items-center gap-3 sm:basis-auto sm:shrink-0">
          <IssuePriority priority={issue.priority} />
          <span className="inline-flex max-w-36">
            <IssueTracker repoId={repoId} trackerId={issue.trackerId} />
          </span>
          {issue.endDate && (
            <Tooltip content={t("issues.endDate")}>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-muted-foreground">
                <CalendarDays className="h-3.5 w-3.5" aria-hidden />
                {formatDate(issue.endDate)}
              </span>
            </Tooltip>
          )}
          <Badge className={cn("border", STATUS_STYLES[issue.status].badge)}>
            {t(STATUS_TITLES[issue.status])}
          </Badge>
          <span className="flex w-14 justify-end">
            <AssigneeAvatars assignees={issue.assignees} />
          </span>
          <IssueProgressIndicator progress={issue.progress} size={32} />
        </div>
      </Link>
    </div>
  );
}
