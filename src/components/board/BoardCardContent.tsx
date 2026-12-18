"use client";
import { Tooltip } from "@/components/ui/Tooltip";

import Link from "next/link";
import { ROUTES } from "@/constants";
import { AssigneeAvatars } from "@/components/issues";
import { IssueTracker } from "@/components/issues/IssueTracker";
import { IssuePriority } from "@/components/issues/IssuePriority";
import { IssueProgressIndicator } from "@/components/issues/IssueProgressIndicator";
import type { Issue } from "@/types";

interface BoardCardContentProps {
  issue: Issue;
  repoId: string;
}

/** Giao diện của một thẻ trên bảng (không có logic kéo-thả, dùng lại cho DragOverlay). */
export function BoardCardContent({ issue, repoId }: BoardCardContentProps) {
  return (
    <>
      <div className="group flex shrink-0 cursor-grab flex-col gap-2 rounded-md border border-border/80 bg-background p-3 transition-colors hover:border-ring">
        <div className="flex h-6 items-center justify-between gap-3">
          <span className="whitespace-nowrap font-mono text-xs text-muted-foreground">
            {issue.issueCode}
          </span>
          <span className="flex items-center gap-2">
            <AssigneeAvatars assignees={issue.assignees} />
            <IssueProgressIndicator progress={issue.progress} />
          </span>
        </div>
        <Tooltip content={issue.title}>
          <Link
            href={ROUTES.issueDetail(repoId, issue.id)}
            className="line-clamp-2 break-words text-left text-sm font-medium leading-5 hover:text-primary hover:underline"
          >
            {issue.title}
          </Link>
        </Tooltip>
        <div className="mt-auto flex items-center justify-between gap-2">
          <span className="min-w-0 flex-1">
            <IssueTracker repoId={repoId} trackerId={issue.trackerId} />
          </span>
          <IssuePriority priority={issue.priority} />
        </div>
      </div>
    </>
  );
}
