"use client";
import { useTranslation } from "@/providers/LanguageProvider";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth, useRepoId, useRepository } from "@/hooks";
import { useMembersStore } from "@/stores/members.store";
import {
  Avatar,
  Button,
  Checkbox,
  ErrorMessage,
  Spinner,
  Modal,
  Input,
  Select,
} from "@/components/ui";
import { Search, UserPlus, RefreshCw } from "lucide-react";
import { useInvitationsStore } from "@/stores/invitations.store";
import type { ProjectInvitation } from "@/types/invitation.types";
import { useCollaborationRefresh } from "@/hooks/useCollaborationRefresh";
import { InviteMembersSheet } from "@/components/invitations/InviteMembersSheet";
import {
  GithubInvitationRows,
  GithubInviteSheet,
} from "@/components/invitations/GithubInvitations";
import { useGithubInvitationsStore } from "@/stores/github-invitations.store";
import { filterGithubInvitations } from "@/utils/memberList";
import { filterPendingInvitations, filterMembers } from "@/utils/memberList";
import { ROUTES } from "@/constants";
import { InvitationActions } from "@/components/invitations/InvitationActions";
import { TransferOwnershipModal } from "./TransferOwnershipModal";
export function RepositoryMembers() {
  const t = useTranslation();
  const id = useRepoId();
  const router = useRouter();
  const { user } = useAuth();
  const { repository } = useRepository(id);
  const state = useMembersStore((s) => s.byRepository[id]);
  const fetch = useMembersStore((s) => s.fetch);
  const sync = useMembersStore((s) => s.sync);
  const remove = useMembersStore((s) => s.remove);
  const leave = useMembersStore((s) => s.leave);
  const savePermissions = useMembersStore((s) => s.setIssueDeletePermissions);
  const [permissionDrafts, setPermissionDrafts] = useState<{
    projectId: string;
    values: Record<string, boolean>;
  }>({ projectId: id, values: {} });
  const [inviteOpen, setInviteOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("ALL");
  const [status, setStatus] = useState("ACTIVE");
  const [transferring, setTransferring] = useState<string | null>(null);
  const [target, setTarget] = useState<{
    id: string;
    name: string;
    action: "remove" | "leave";
  } | null>(null);
  useEffect(() => {
    void fetch(id);
  }, [id, fetch]);
  const invitations = useInvitationsStore((s) => s.byProject[id]);
  const loadInvitations = useInvitationsStore((s) => s.load);
  const revoke = useInvitationsStore((s) => s.revoke);
  const resend = useInvitationsStore((s) => s.resend);
  const [resent, setResent] = useState<{ projectId: string; email: string } | null>(null);
  const resentEmail = resent?.projectId === id ? resent.email : "";
  const [revoking, setRevoking] = useState<ProjectInvitation | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const local = repository?.providerType === "KANBANGIT";
  const canManage = repository?.canManage === true && state?.canManage === true;
  const draftValues = permissionDrafts.projectId === id ? permissionDrafts.values : {};
  const permissionChanges = canManage
    ? (state?.members ?? [])
        .filter(
          (member) =>
            member.isActive &&
            member.role === "MEMBER" &&
            member.userId &&
            Object.hasOwn(draftValues, member.id) &&
            draftValues[member.id] !== (member.canDeleteIssues === true),
        )
        .map((member) => ({ memberId: member.id, canDeleteIssues: draftValues[member.id] }))
    : [];
  const current = state?.members.find((m) => m.userId === user?.id && m.isActive);
  const filtered = filterMembers(state?.members ?? [], search, role, status);
  const showInvitations = local && canManage;
  const showGithubInvitations = repository?.providerType === "GITHUB" && canManage;
  const githubInvitations = useGithubInvitationsStore((s) => s.byProject[id]);
  const loadGithubInvitations = useGithubInvitationsStore((s) => s.load);
  useEffect(() => {
    if (showGithubInvitations) void loadGithubInvitations(id);
  }, [id, showGithubInvitations, loadGithubInvitations]);
  useEffect(() => {
    if (showInvitations) void loadInvitations(id);
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, [id, showInvitations, loadInvitations]);
  useCollaborationRefresh(id, () => {
    void fetch(id);
    if (showInvitations) void loadInvitations(id);
  });
  const pending = showInvitations
    ? filterPendingInvitations(invitations?.data ?? [], search, role, status, now)
    : [];
  const githubPending = showGithubInvitations
    ? filterGithubInvitations(githubInvitations?.data ?? [], search, role, status)
    : [];
  return (
    <section className="space-y-4">
      <div className="space-y-1 pb-2">
        <h1 className="text-xl font-semibold tracking-tight">Team</h1>
        <p className="text-sm text-muted-foreground">
          {t("repositories.manageProjectMembersAndInvitations")}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-72">
          <Search
            aria-hidden
            className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground"
          />
          <Input
            name="filter-members"
            aria-label={t("repositories.searchMembers")}
            placeholder={t("repositories.searchMembers2")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 pl-9"
          />
        </div>
        <div className="w-36">
          <Select
            aria-label={t("repositories.filterByRole")}
            value={role}
            onChange={setRole}
            className="h-9 text-xs"
            options={[
              { value: "ALL", label: t("repositories.allRoles") },
              { value: "OWNER", label: "Owner" },
              { value: "MEMBER", label: "Member" },
            ]}
          />
        </div>
        <div className="w-44">
          <Select
            aria-label={t("repositories.filterMembershipStatus")}
            value={status}
            onChange={setStatus}
            className="h-9 text-xs"
            options={[
              { value: "ACTIVE", label: t("teams.currentPeople") },
              ...(showInvitations || showGithubInvitations
                ? [{ value: "INVITED", label: t("teams.invited") }]
                : []),
              { value: "INACTIVE", label: t("repositories.inactive") },
              { value: "ALL", label: t("repositories.allStatuses") },
            ]}
          />
        </div>
        <div className="flex flex-1 justify-end gap-2">
          {showGithubInvitations && (
            <Button
              variant="ghost"
              size="sm"
              loading={githubInvitations?.loading}
              disabled={githubInvitations?.busy}
              onClick={() => void loadGithubInvitations(id)}
            >
              {t("invitations.refreshGithubInvitations")}
            </Button>
          )}
          {canManage && (
            <Button
              size="sm"
              disabled={state?.busy || state?.loading}
              onClick={() => setInviteOpen(true)}
            >
              <UserPlus className="size-3.5" />
              {t("common.addMember")}
            </Button>
          )}
          {canManage && !local && (
            <Button
              size="sm"
              variant="secondary"
              loading={state?.busy}
              onClick={async () => {
                await sync(id);
                await loadGithubInvitations(id);
              }}
            >
              <RefreshCw className="size-3.5" />
              {t("repositories.syncFromGitHub")}
            </Button>
          )}
          {local && current?.role === "MEMBER" && (
            <Button
              size="sm"
              variant="secondary"
              disabled={state?.busy}
              onClick={() => setTarget({ id: current.id, name: "", action: "leave" })}
            >
              {t("repositories.leaveProject")}
            </Button>
          )}
        </div>
      </div>
      {state?.loading && <Spinner />}
      {state?.error && <ErrorMessage message={state.error} onRetry={() => fetch(id)} />}
      {showInvitations && resentEmail && !invitations?.error && (
        <p role="status" className="text-sm text-emerald-600 dark:text-emerald-400">
          {t("invitations.invitationResent", { email: resentEmail })}
        </p>
      )}
      {showInvitations && invitations?.error && (
        <ErrorMessage message={invitations.error} onRetry={() => loadInvitations(id)} />
      )}
      {showInvitations && invitations?.loading && <Spinner />}
      {showGithubInvitations && githubInvitations?.error && (
        <ErrorMessage message={githubInvitations.error} onRetry={() => loadGithubInvitations(id)} />
      )}
      <div className="overflow-hidden rounded-lg border">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-muted/30 text-[11px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">{t("common.members")}</th>
                <th className="px-4 py-3 font-medium">{t("repositories.role")}</th>
                <th className="px-4 py-3 font-medium">{t("common.status")}</th>
                <th className="px-4 py-3 text-right font-medium">
                  <span className="sr-only">{t("common.actions")}</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {filtered.map((member) => (
                <tr className="hover:bg-muted/20" key={member.id}>
                  <td className="px-4 py-4">
                    <div className="flex min-w-48 items-center gap-3">
                      {member.avatarUrl ? (
                        <Avatar src={member.avatarUrl} alt={member.login} size={32} />
                      ) : (
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-full border bg-muted text-xs text-muted-foreground">
                          {(member.displayName || member.login || "?").slice(0, 1).toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 break-words text-sm font-medium">
                          {member.displayName ||
                            member.login ||
                            member.email ||
                            t("common.members")}
                          {member.userId === user?.id && (
                            <span className="rounded border px-1.5 py-0.5 text-[10px] font-normal text-muted-foreground">
                              {t("repositories.you")}
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          @{member.login}
                          {!local && ` · ${member.githubPermission}`}
                          {!member.userId ? t("repositories.hasNotSignedInToKanbanGit") : ""}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-4">
                    {member.role === "OWNER" ? "Owner" : "Member"}
                  </td>
                  <td className="whitespace-nowrap px-4 py-4">
                    <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                      <span
                        className={`size-1.5 rounded-full ${member.isActive ? "bg-emerald-500" : "bg-muted-foreground"}`}
                      />
                      {member.isActive ? t("repositories.active") : t("repositories.inactive")}
                    </span>
                  </td>
                  <td className="px-4 py-4 text-right">
                    {canManage && member.isActive && member.role !== "OWNER" && (
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        {member.userId && (
                          <label
                            htmlFor={`issue-delete-${member.id}`}
                            className={`mr-2 inline-flex min-h-9 cursor-pointer items-center gap-2.5 whitespace-nowrap text-xs ${state.busy ? "cursor-wait opacity-70" : ""}`}
                          >
                            <Checkbox
                              id={`issue-delete-${member.id}`}
                              variant="setting"
                              checked={draftValues[member.id] ?? member.canDeleteIssues === true}
                              disabled={state.busy}
                              onCheckedChange={(checked) => {
                                setPermissionDrafts((current) => ({
                                  projectId: id,
                                  values: {
                                    ...(current.projectId === id ? current.values : {}),
                                    [member.id]: checked,
                                  },
                                }));
                              }}
                            />
                            {t("repositories.allowIssueDeletion")}
                          </label>
                        )}
                        {member.userId && (
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={state.busy}
                            onClick={() => setTransferring(member.id)}
                          >
                            {t("repositories.transferOwnership")}
                          </Button>
                        )}
                        {local && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-destructive"
                            disabled={state.busy}
                            onClick={() =>
                              setTarget({ id: member.id, name: member.login, action: "remove" })
                            }
                          >
                            {t("repositories.remove")}
                          </Button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {pending.map((invitation) => (
                <tr key={"invitation-" + invitation.id} className="hover:bg-muted/20">
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-3">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-full border text-xs text-muted-foreground">
                        {invitation.email.slice(0, 1).toUpperCase()}
                      </span>
                      <span className="break-all text-sm">{invitation.email}</span>
                      <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium uppercase text-amber-700 dark:text-amber-400">
                        {t("teams.invited")}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-4">Member</td>
                  <td className="px-4 py-4 text-xs text-muted-foreground">
                    {t("invitations.pending")}
                  </td>
                  <td className="px-4 py-4 text-right">
                    <InvitationActions
                      email={invitation.email}
                      busy={invitations?.busy ?? false}
                      onResend={async () => {
                        setResent(null);
                        const success = await resend(id, invitation.id);
                        if (success) setResent({ projectId: id, email: invitation.email });
                        return success;
                      }}
                      onCancel={() => {
                        setResent(null);
                        setRevoking(invitation);
                      }}
                    />
                  </td>
                </tr>
              ))}
              {showGithubInvitations && (
                <GithubInvitationRows key={id} projectId={id} invitations={githubPending} />
              )}
              {!state?.loading &&
                !invitations?.loading &&
                !githubInvitations?.loading &&
                !filtered.length &&
                !pending.length &&
                !githubPending.length &&
                !state?.error && (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-4 py-12 text-center text-sm text-muted-foreground"
                    >
                      {t("repositories.noMatchingMembers")}
                    </td>
                  </tr>
                )}
            </tbody>
          </table>
        </div>
        <div className="border-t px-4 py-3 text-xs text-muted-foreground">
          {t("teams.directoryCount", {
            members: filtered.length,
            invited: pending.length + githubPending.length,
          })}
        </div>
      </div>
      {permissionChanges.length > 0 && (
        <div className="flex flex-wrap items-center justify-end gap-3">
          <span role="status" className="mr-auto text-xs text-muted-foreground">
            {t("repositories.pendingPermissionChanges", { count: permissionChanges.length })}
          </span>
          <Button
            size="sm"
            variant="secondary"
            disabled={state?.busy}
            onClick={() => setPermissionDrafts({ projectId: id, values: {} })}
          >
            {t("common.cancel")}
          </Button>
          <Button
            size="sm"
            loading={state?.busy}
            onClick={async () => {
              if (state?.busy) return;
              if (await savePermissions(id, permissionChanges))
                setPermissionDrafts((current) =>
                  current.projectId === id ? { projectId: id, values: {} } : current,
                );
            }}
          >
            {t("common.saveChanges")}
          </Button>
        </div>
      )}
      <Modal
        size="sm"
        open={!!revoking && showInvitations}
        title={t("teams.cancelInvitation")}
        onClose={() => {
          if (!invitations?.busy) setRevoking(null);
        }}
      >
        <p className="text-sm">{t("teams.cancelInvitationConfirm", { email: revoking?.email })}</p>
        {invitations?.error && <ErrorMessage message={invitations.error} />}
        <div className="mt-4 flex justify-end gap-2">
          <Button
            variant="secondary"
            disabled={invitations?.busy}
            onClick={() => setRevoking(null)}
          >
            {t("common.cancel")}
          </Button>
          <Button
            variant="danger"
            loading={invitations?.busy}
            onClick={async () => {
              if (revoking && (await revoke(id, revoking.id))) setRevoking(null);
            }}
          >
            {t("teams.cancelInvitation")}
          </Button>
        </div>
      </Modal>
      {local && canManage && (
        <InviteMembersSheet
          key={id}
          projectId={id}
          projectName={repository?.displayName ?? repository?.fullName}
          open={inviteOpen}
          onClose={() => setInviteOpen(false)}
        />
      )}
      {showGithubInvitations && (
        <GithubInviteSheet
          key={id}
          projectId={id}
          projectName={repository?.displayName ?? repository?.fullName}
          open={inviteOpen}
          onClose={() => setInviteOpen(false)}
        />
      )}
      {transferring && canManage && repository && (
        <TransferOwnershipModal
          key={`${id}:${transferring}`}
          projectId={id}
          projectName={repository.displayName ?? repository.fullName}
          initialMemberId={transferring}
          onClose={() => setTransferring(null)}
        />
      )}
      <Modal
        open={!!target}
        title={
          target?.action === "leave"
            ? t("repositories.leaveProject")
            : t("repositories.removeMember")
        }
        onClose={() => {
          if (!state?.busy) setTarget(null);
        }}
      >
        <p className="text-sm">
          {target?.action === "leave"
            ? t("repositories.youWillLoseAccessToThisProject")
            : t("repositories.removeFromTheProjectWorkHistoryIs", {
                value0: target?.name,
              })}
        </p>
        {state?.error && <ErrorMessage message={state.error} />}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" disabled={state?.busy} onClick={() => setTarget(null)}>
            {t("common.cancel")}
          </Button>
          <Button
            variant="danger"
            loading={state?.busy}
            onClick={async () => {
              if (!target) return;
              const ok = target.action === "leave" ? await leave(id) : await remove(id, target.id);
              if (ok) {
                setTarget(null);
                if (target.action === "leave") router.replace(ROUTES.repositories);
              }
            }}
          >
            {t("repositories.confirm")}
          </Button>
        </div>
      </Modal>
    </section>
  );
}
