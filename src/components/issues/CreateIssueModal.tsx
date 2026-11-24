"use client";
import { useTranslation } from "@/providers/LanguageProvider";

import { Modal } from "@/components/ui";
import { useRepoId, useRepository } from "@/hooks";
import type { CreateIssuePayload } from "@/types";
import { IssueForm } from "./IssueForm";
import { useIssuesStore } from "@/stores/issues.store";

interface CreateIssueModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (payload: CreateIssuePayload) => Promise<unknown>;
  parentId?: string;
}

/** Hộp thoại tạo issue mới (có AI kiểm tra trùng lặp). Dùng ở cả Kanban và danh sách issue. */
export function CreateIssueModal({ open, onClose, onCreate, parentId }: CreateIssueModalProps) {
  const t = useTranslation();
  const repoId = useRepoId();
  const { repository } = useRepository(repoId);
  const parent = useIssuesStore((s) =>
    parentId ? s.byRepository[repoId]?.issues.find((issue) => issue.id === parentId) : undefined,
  );
  return (
    <Modal
      open={open}
      context={parent?.title ?? repository?.displayName ?? repository?.fullName ?? "KanbanGit"}
      title={parentId ? t("issues.createSubIssue") : t("issues.newIssue")}
      onClose={onClose}
    >
      <IssueForm
        initialValues={parentId ? { parentId } : undefined}
        submitLabel={t("issues.createIssue")}
        checkDuplicate
        onCancel={onClose}
        onSubmit={async (payload) => {
          await onCreate(payload);
          onClose();
        }}
      />
    </Modal>
  );
}
