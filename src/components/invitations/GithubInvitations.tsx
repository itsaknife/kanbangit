"use client";
import { useState } from "react";
import { UserPlus } from "lucide-react";
import { Avatar, Button, ErrorMessage, Input, Modal, Sheet } from "@/components/ui";
import { ProviderIcon } from "@/components/auth/ProviderIcon";
import { useTranslation } from "@/providers/LanguageProvider";
import { useGithubInvitationsStore } from "@/stores/github-invitations.store";
import type { GithubInvitation } from "@/types/github-invitation.types";

export function GithubInviteSheet({
  projectId,
  projectName,
  open,
  onClose,
}: {
  projectId: string;
  projectName?: string;
  open: boolean;
  onClose: () => void;
}) {
  const t = useTranslation();
  const [username, setUsername] = useState("");
  const [notice, setNotice] = useState<"INVITED" | "ALREADY_MEMBER" | null>(null);
  const state = useGithubInvitationsStore((s) => s.byProject[projectId]);
  const invite = useGithubInvitationsStore((s) => s.invite);
  return (
    <Sheet
      open={open}
      onClose={() => {
        if (!state?.busy) onClose();
      }}
      title={t("invitations.inviteOnGithub")}
      context={projectName ?? "KanbanGit"}
      description={t("invitations.githubInvitationDescription")}
    >
      <form
        className="space-y-5"
        onSubmit={async (event) => {
          event.preventDefault();
          setNotice(null);
          const result = await invite(projectId, username);
          if (result) {
            setNotice(result.status);
            setUsername("");
          }
        }}
      >
        <div className="flex items-center gap-3 border-b pb-4">
          <ProviderIcon provider="GITHUB" />
          <div>
            <p className="text-sm font-medium">{t("invitations.github")}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("invitations.githubAcceptFirst")}
            </p>
          </div>
        </div>
        <Input
          name="github-username"
          label={t("invitations.githubUsername")}
          placeholder="octocat"
          autoComplete="off"
          required
          maxLength={39}
          pattern="[a-zA-Z0-9]([a-zA-Z0-9]|-(?=[a-zA-Z0-9]))*"
          value={username}
          disabled={state?.busy}
          onChange={(event) => {
            setUsername(event.target.value);
            setNotice(null);
          }}
        />
        {state?.actionError && <ErrorMessage message={state.actionError} />}
        {notice && (
          <p role="status" className="text-sm text-muted-foreground">
            {t(
              notice === "INVITED"
                ? "invitations.githubInvitationSent"
                : "invitations.githubAlreadyMember",
            )}
          </p>
        )}
        <div className="flex justify-end gap-2 border-t pt-4">
          <Button variant="secondary" disabled={state?.busy} onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" loading={state?.busy} disabled={!username.trim()}>
            <UserPlus className="size-3.5" />
            {t("invitations.sendGithubInvitation")}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

export function GithubInvitationRows({
  projectId,
  invitations,
}: {
  projectId: string;
  invitations: GithubInvitation[];
}) {
  const t = useTranslation();
  const [canceling, setCanceling] = useState<GithubInvitation | null>(null);
  const state = useGithubInvitationsStore((s) => s.byProject[projectId]);
  const cancel = useGithubInvitationsStore((s) => s.cancel);
  return (
    <>
      {invitations.map((invitation) => (
        <tr key={`github-${invitation.id}`} className="hover:bg-muted/20">
          <td className="px-4 py-4">
            <div className="flex items-center gap-3">
              {invitation.avatarUrl ? (
                <Avatar src={invitation.avatarUrl} alt={invitation.login ?? "GitHub"} size={32} />
              ) : (
                <span className="flex size-8 items-center justify-center rounded-full border text-xs">
                  {(invitation.login ?? "?").slice(0, 1).toUpperCase()}
                </span>
              )}
              <span className="break-all text-sm">
                {invitation.login ? `@${invitation.login}` : t("invitations.githubPendingUser")}
              </span>
              <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium uppercase text-amber-700 dark:text-amber-400">
                {t("teams.invited")}
              </span>
            </div>
          </td>
          <td className="px-4 py-4">Member</td>
          <td className="px-4 py-4 text-xs text-muted-foreground">{t("invitations.pending")}</td>
          <td className="px-4 py-4 text-right">
            <Button
              size="sm"
              variant="secondary"
              disabled={state?.busy}
              onClick={() => setCanceling(invitation)}
            >
              {t("teams.cancelInvitation")}
            </Button>
            {canceling?.id === invitation.id && (
              <Modal
                size="sm"
                open
                title={t("teams.cancelInvitation")}
                onClose={() => {
                  if (!state?.busy) setCanceling(null);
                }}
              >
                <p className="text-sm">
                  {t("invitations.cancelGithubInvitationConfirm", {
                    username: canceling.login ?? t("invitations.githubPendingUser"),
                  })}
                </p>
                {state?.actionError && <ErrorMessage message={state.actionError} />}
                <div className="mt-4 flex justify-end gap-2">
                  <Button
                    variant="secondary"
                    disabled={state?.busy}
                    onClick={() => setCanceling(null)}
                  >
                    {t("common.cancel")}
                  </Button>
                  <Button
                    variant="danger"
                    loading={state?.busy}
                    onClick={async () => {
                      if (await cancel(projectId, canceling.id)) setCanceling(null);
                    }}
                  >
                    {t("teams.cancelInvitation")}
                  </Button>
                </div>
              </Modal>
            )}
          </td>
        </tr>
      ))}
    </>
  );
}
