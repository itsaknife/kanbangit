"use client";
import { useTranslation } from "@/providers/LanguageProvider";
import { useEffect, useState } from "react";
import { Mail, UserPlus, Users } from "lucide-react";
import { Button, ErrorMessage, Input, Sheet } from "@/components/ui";
import { useInvitationsStore } from "@/stores/invitations.store";
import { useMembersStore } from "@/stores/members.store";
import { invitationStatus } from "@/utils/invitation";
import { AddProjectMember } from "./AddProjectMember";

export function InviteMembersSheet({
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
  const [method, setMethod] = useState<"email" | "account">("email");
  const [email, setEmail] = useState("");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!open) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [open]);
  const [sent, setSent] = useState<string | null>(null);
  const state = useInvitationsStore((s) => s.byProject[projectId]);
  const membersBusy = useMembersStore((s) => s.byRepository[projectId]?.busy);
  const create = useInvitationsStore((s) => s.create);
  const busy = state?.busy || membersBusy;
  const duplicate = state?.data.some(
    (i) =>
      i.email.toLowerCase() === email.trim().toLowerCase() &&
      invitationStatus(i, now) === "PENDING",
  );
  return (
    <Sheet
      open={open}
      onClose={() => {
        if (!busy) onClose();
      }}
      title={t("common.addMember")}
      context={projectName ?? "KanbanGit"}
      description={t("invitations.inviteByEmailOrAddAnExisting")}
    >
      <div className="space-y-6">
        <div
          className="flex gap-1 rounded-lg bg-muted p-1"
          role="group"
          aria-label={t("invitations.howToAddMembers")}
        >
          <Button
            variant={method === "email" ? "secondary" : "ghost"}
            size="sm"
            className="flex-1"
            aria-pressed={method === "email"}
            disabled={busy}
            onClick={() => setMethod("email")}
          >
            <Mail className="size-3.5" />
            {t("common.byEmail")}
          </Button>
          <Button
            variant={method === "account" ? "secondary" : "ghost"}
            size="sm"
            className="flex-1"
            aria-pressed={method === "account"}
            disabled={busy}
            onClick={() => setMethod("account")}
          >
            <Users className="size-3.5" />
            {t("invitations.existingAccount")}
          </Button>
        </div>
        <div className="flex items-start gap-3 border-b pb-5">
          <span className="rounded-md bg-muted p-2">
            <UserPlus className="size-4 text-muted-foreground" />
          </span>
          <div>
            <p className="text-sm font-medium">Member</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              {t("invitations.collaborateOnIssuesCommentsAndTimeTracking")}
            </p>
          </div>
        </div>
        {method === "account" ? (
          <AddProjectMember projectId={projectId} />
        ) : (
          <form
            className="space-y-5"
            onSubmit={async (e) => {
              e.preventDefault();
              if (duplicate || busy) return;
              const address = email.trim();
              if (await create(projectId, address)) {
                setSent(address);
                setEmail("");
              }
            }}
          >
            <Input
              name="invite-email"
              label={t("invitations.emailAddress")}
              placeholder="name@example.com"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              value={email}
              disabled={busy}
              onChange={(e) => {
                setEmail(e.target.value);
                setSent(null);
              }}
            />
            <p className="text-xs leading-5 text-muted-foreground">
              {t("invitations.recipientsMustSignInWithAMatching")}
            </p>
            {duplicate && (
              <p role="status" className="text-sm text-muted-foreground">
                {t("invitations.thisEmailAlreadyHasAPendingInvitation")}
              </p>
            )}
            {sent && (
              <p
                role="status"
                className="rounded-md border border-emerald-500/25 bg-emerald-500/5 p-3 text-sm"
              >
                {t("invitations.invitationSentTo")}
                <strong className="break-all">{sent}</strong>.
              </p>
            )}
            {state?.error && <ErrorMessage message={state.error} />}
            <div className="flex justify-end gap-2 border-t pt-4">
              <Button variant="secondary" disabled={busy} onClick={onClose}>
                {t("common.close")}
              </Button>
              <Button
                type="submit"
                loading={state?.busy}
                disabled={!email.trim() || duplicate || busy}
              >
                <Mail className="size-3.5" />
                {t("invitations.sendInvitation")}
              </Button>
            </div>
          </form>
        )}
      </div>
    </Sheet>
  );
}
