"use client";
import { useTranslation } from "@/providers/LanguageProvider";
import { useEffect, useState } from "react";
import { Eye, Pen, Plus, Trash2 } from "lucide-react";
import { useRepoId, useRepository } from "@/hooks";
import { useTeamsStore } from "@/stores/teams.store";
import { useMembersStore } from "@/stores/members.store";
import type { Team } from "@/types/team.types";
import {
  Button,
  Checkbox,
  EmptyState,
  ErrorMessage,
  Input,
  Modal,
  Spinner,
  Textarea,
} from "@/components/ui";

export function TeamManagement() {
  const t = useTranslation();
  const id = useRepoId();
  const { repository } = useRepository(id);
  const state = useTeamsStore((s) => s.byProject[id]);
  const load = useTeamsStore((s) => s.load);
  const save = useTeamsStore((s) => s.save);
  const remove = useTeamsStore((s) => s.remove);
  const setMembers = useTeamsStore((s) => s.setMembers);
  const members = useMembersStore((s) => s.byRepository[id]);
  const loadMembers = useMembersStore((s) => s.fetch);
  const [editor, setEditor] = useState<{
    teamId: string | null;
    name: string;
    description: string;
  } | null>(null);
  const [membership, setMembership] = useState<{ team: Team; ids: string[] } | null>(null);
  const [deleting, setDeleting] = useState<Team | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    void load(id);
    void loadMembers(id);
  }, [id, load, loadMembers]);
  const canManage = repository?.canManage === true;
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3 border-b pb-3">
        <h2 className="text-base font-semibold">{t("teams.groupsHeading")}</h2>
        {canManage && (
          <Button
            size="sm"
            disabled={state?.busy}
            onClick={() => {
              setSaved(false);
              setEditor({ teamId: null, name: "", description: "" });
            }}
          >
            <Plus className="size-3.5" />
            {t("teams.createTeam")}
          </Button>
        )}
      </div>
      {saved && (
        <p role="status" className="text-sm">
          {t("teams.teamSaved")}
        </p>
      )}
      {state?.loading && <Spinner />}
      {state?.error && <ErrorMessage message={state.error} onRetry={() => load(id)} />}
      {state?.loaded && !state.data.length && !state.error && (
        <EmptyState
          title={t("teams.noTeamsYet")}
          description={t("teams.theOwnerCanCreateTeamsForThis")}
        />
      )}
      <ul className="divide-y rounded-md border">
        {state?.data.map((team) => (
          <li key={team.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-3">
            <div className="min-w-0 flex-1">
              <button
                type="button"
                className="rounded text-left text-sm font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => setViewing(team.id)}
              >
                {team.name}
              </button>
            </div>
            {canManage && (
              <div className="flex flex-wrap gap-1">
                <Button
                  size="icon"
                  variant="secondary"
                  title={t("common.members")}
                  aria-label={t("common.members")}
                  disabled={state.busy}
                  onClick={() =>
                    setMembership({ team, ids: team.members.map((m) => m.repositoryMemberId) })
                  }
                >
                  <Eye className="size-3.5" aria-hidden="true" />
                </Button>
                <Button
                  size="icon"
                  variant="secondary"
                  title={t("teams.editTeam")}
                  aria-label={t("teams.editTeam")}
                  disabled={state.busy}
                  onClick={() =>
                    setEditor({
                      teamId: team.id,
                      name: team.name,
                      description: team.description ?? "",
                    })
                  }
                >
                  <Pen className="size-3.5" aria-hidden="true" />
                </Button>
                <Button
                  size="icon"
                  variant="danger-outline"
                  title={t("teams.deleteTeam")}
                  aria-label={t("teams.deleteTeam")}
                  disabled={state.busy}
                  onClick={() => setDeleting(team)}
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <Modal
        size="sm"
        open={viewing !== null}
        title={state?.data.find((team) => team.id === viewing)?.name ?? t("common.members")}
        onClose={() => setViewing(null)}
      >
        {members?.loading && <Spinner />}
        {members?.error && <ErrorMessage message={members.error} onRetry={() => loadMembers(id)} />}
        <ul className="max-h-80 divide-y overflow-y-auto">
          {state?.data
            .find((team) => team.id === viewing)
            ?.members.map((entry) => {
              const person = members?.members.find((m) => m.id === entry.repositoryMemberId);
              return (
                <li key={entry.repositoryMemberId} className="py-3 text-sm">
                  {person?.displayName || person?.login || person?.email || t("common.members")}
                </li>
              );
            })}
        </ul>
        {!state?.data.find((team) => team.id === viewing)?.members.length && (
          <p className="text-sm text-muted-foreground">{t("teams.noMembers")}</p>
        )}
      </Modal>
      <Modal
        open={!!editor && canManage}
        title={editor?.teamId ? t("teams.editTeam") : t("teams.createTeam")}
        context={repository?.displayName ?? repository?.fullName ?? "KanbanGit"}
        size="sm"
        onClose={() => {
          if (!state?.busy) setEditor(null);
        }}
      >
        {editor && (
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!editor.name.trim()) return;
              if (
                await save(id, editor.teamId, {
                  name: editor.name.trim(),
                  description: editor.description.trim(),
                })
              ) {
                setEditor(null);
                setSaved(true);
              }
            }}
          >
            <fieldset className="space-y-4" disabled={state?.busy}>
              <Input
                name="team-name"
                label={t("teams.teamName")}
                required
                maxLength={80}
                autoFocus
                value={editor.name}
                onChange={(e) => setEditor({ ...editor, name: e.target.value })}
              />
              <Textarea
                name="team-description"
                label={t("common.description")}
                maxLength={5000}
                value={editor.description}
                onChange={(e) => setEditor({ ...editor, description: e.target.value })}
              />
            </fieldset>
            {state?.error && <ErrorMessage message={state.error} />}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" disabled={state?.busy} onClick={() => setEditor(null)}>
                {t("common.cancel")}
              </Button>
              <Button type="submit" loading={state?.busy} disabled={!editor.name.trim()}>
                {t("teams.save")}
              </Button>
            </div>
          </form>
        )}
      </Modal>
      <Modal
        open={!!membership && canManage}
        title={t("teams.members", { value0: membership?.team.name ?? "" })}
        context={
          membership?.team.name ?? repository?.displayName ?? repository?.fullName ?? "KanbanGit"
        }
        size="sm"
        onClose={() => {
          if (!state?.busy) setMembership(null);
        }}
      >
        {membership && (
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await setMembers(id, membership.team.id, membership.ids)) {
                setMembership(null);
                setSaved(true);
              }
            }}
          >
            {members?.loading && <Spinner />}
            {members?.error && (
              <ErrorMessage message={members.error} onRetry={() => loadMembers(id)} />
            )}
            <fieldset
              disabled={state?.busy || members?.loading || !!members?.error}
              className="max-h-72 space-y-3 overflow-y-auto"
            >
              {members?.members
                .filter((m) => m.isActive)
                .map((m) => (
                  <label
                    key={m.id}
                    className="flex items-center gap-2 text-sm"
                    htmlFor={`team-member-${m.id}`}
                  >
                    <Checkbox
                      id={`team-member-${m.id}`}
                      checked={membership.ids.includes(m.id)}
                      onCheckedChange={(checked) =>
                        setMembership({
                          ...membership,
                          ids: checked
                            ? [...membership.ids, m.id]
                            : membership.ids.filter((value) => value !== m.id),
                        })
                      }
                    />
                    {m.displayName || m.login || m.email || t("common.members")}
                  </label>
                ))}
            </fieldset>
            {state?.error && <ErrorMessage message={state.error} />}
            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                disabled={state?.busy}
                onClick={() => setMembership(null)}
              >
                {t("common.cancel")}
              </Button>
              <Button
                type="submit"
                loading={state?.busy}
                disabled={members?.loading || !!members?.error}
              >
                {t("teams.saveMembers")}
              </Button>
            </div>
          </form>
        )}
      </Modal>
      <Modal
        open={!!deleting && canManage}
        title={t("teams.deleteTeam")}
        onClose={() => {
          if (!state?.busy) setDeleting(null);
        }}
      >
        <p className="text-sm">
          {t("teams.deleteTeam2")}
          {deleting?.name}
          {t("teams.issuesWillBeUnassignedFromThisTeam")}
        </p>
        {state?.error && <ErrorMessage message={state.error} />}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" disabled={state?.busy} onClick={() => setDeleting(null)}>
            {t("common.cancel")}
          </Button>
          <Button
            variant="danger"
            loading={state?.busy}
            onClick={async () => {
              if (deleting && (await remove(id, deleting.id))) setDeleting(null);
            }}
          >
            {t("teams.deleteTeam")}
          </Button>
        </div>
      </Modal>
    </section>
  );
}
