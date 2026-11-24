"use client";

import { useEffect, useState } from "react";
import { ArrowRightLeft, TriangleAlert } from "lucide-react";
import { Avatar, Button, ErrorMessage, Input, Modal, Select, Spinner } from "@/components/ui";
import { useMembersStore } from "@/stores/members.store";
import { useTranslation } from "@/providers/LanguageProvider";

interface Props {
  projectId: string;
  projectName: string;
  initialMemberId?: string;
  onClose: () => void;
}

export function TransferOwnershipModal({
  projectId,
  projectName,
  initialMemberId = "",
  onClose,
}: Props) {
  const t = useTranslation();
  const state = useMembersStore((s) => s.byRepository[projectId]);
  const fetch = useMembersStore((s) => s.fetch);
  const transfer = useMembersStore((s) => s.transfer);
  const [memberId, setMemberId] = useState(initialMemberId);
  const [confirmation, setConfirmation] = useState("");
  useEffect(() => {
    void fetch(projectId);
  }, [projectId, fetch]);
  const candidates = (state?.members ?? []).filter(
    (member) => member.isActive && member.role === "MEMBER" && member.userId,
  );
  const selected = candidates.find((member) => member.id === memberId);
  const busy = state?.busy === true;
  const ready = state?.canManage === true && !state.loading && !state.error;
  const valid = ready && !!selected && confirmation === projectName;
  return (
    <Modal
      open
      size="sm"
      context={projectName}
      title={t("repositories.transferOwnership")}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <form
        className="space-y-5"
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy || !valid) return;
          if (await transfer(projectId, memberId, confirmation)) onClose();
        }}
      >
        <p className="flex gap-2 text-sm text-muted-foreground">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-500" aria-hidden="true" />
          {t("repositories.transferOwnershipDescription")}
        </p>
        {state?.loading && <Spinner />}
        {state?.error && <ErrorMessage message={state.error} onRetry={() => fetch(projectId)} />}
        {ready && !candidates.length && (
          <p className="text-sm text-muted-foreground">{t("repositories.noEligibleOwners")}</p>
        )}
        <Select
          name="new-owner"
          label={t("repositories.newOwner")}
          placeholder={t("repositories.selectNewOwner")}
          value={selected?.id ?? ""}
          disabled={busy || !ready || !candidates.length}
          onChange={setMemberId}
          options={candidates.map((member) => ({
            value: member.id,
            label: member.displayName || member.login || member.email || "Member",
            description: member.email || `@${member.login}`,
            icon: member.avatarUrl ? <Avatar src={member.avatarUrl} alt="" size={20} /> : undefined,
          }))}
        />
        {selected && (
          <p className="text-sm">
            {t("repositories.youWillBecomeAMemberAndTransfer", {
              value0: selected.displayName || selected.login || selected.email,
            })}
          </p>
        )}
        <div className="space-y-2">
          <p className="break-words text-sm">
            {t("repositories.typeTheExactProjectNameToConfirm")} <strong>{projectName}</strong>
          </p>
          <Input
            name="transfer-confirmation"
            label={t("repositories.confirmationName")}
            autoComplete="off"
            spellCheck={false}
            value={confirmation}
            disabled={busy}
            required
            onChange={(event) => setConfirmation(event.target.value)}
          />
        </div>
        <div className="flex justify-end gap-2 border-t pt-4">
          <Button variant="secondary" disabled={busy} onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" variant="danger" loading={busy} disabled={!valid}>
            <ArrowRightLeft className="size-3.5" aria-hidden="true" />
            {t("repositories.confirmTransferOwnership")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
