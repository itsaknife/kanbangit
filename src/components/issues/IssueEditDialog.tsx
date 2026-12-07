"use client";
import { useTranslation } from "@/providers/LanguageProvider";
import { Modal } from "@/components/ui";
import { useIssue } from "@/hooks";
import type { Issue } from "@/types";
import { IssueForm } from "./IssueForm";
interface IssueEditDialogProps {
  issue: Issue;
  repoId: string;
  open: boolean;
  onClose: () => void;
}
export function IssueEditDialog({ issue, repoId, open, onClose }: IssueEditDialogProps) {
  const t = useTranslation();
  const { updateIssue } = useIssue(repoId, issue.id);
  return (
    <Modal
      open={open}
      context={issue.title}
      title={t("issues.editIssue", { value0: issue.issueCode })}
      onClose={onClose}
    >
      <IssueForm
        initialAssignee={issue.assignees[0]}
        issueId={issue.id}
        initialValues={{
          trackerId: issue.trackerId,
          teamId: issue.teamId ?? "",
          title: issue.title,
          body: issue.body ?? "",
          assigneeId: issue.assigneeId ?? "",
          startDate: issue.startDate ?? "",
          endDate: issue.endDate ?? "",
          estimateHours: issue.estimateMinutes === null ? "" : String(issue.estimateMinutes / 60),
          parentId: issue.parentId ?? "",
          status: issue.status,
          priority: issue.priority ?? "normal",
        }}
        submitLabel={t("common.saveChanges")}
        onCancel={onClose}
        onSubmit={async (payload) => {
          await updateIssue(payload);
          onClose();
        }}
      />
    </Modal>
  );
}
