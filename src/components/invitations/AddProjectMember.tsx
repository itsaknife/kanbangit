"use client";
import { useTranslation } from "@/providers/LanguageProvider";
import { useEffect, useState } from "react";
import { Button, ErrorMessage, Input, Spinner } from "@/components/ui";
import { useInvitationsStore } from "@/stores/invitations.store";
import { useMembersStore } from "@/stores/members.store";
export function AddProjectMember({ projectId }: { projectId: string }) {
  const t = useTranslation();
  const [query, setQuery] = useState("");
  const [searched, setSearched] = useState("");
  const [added, setAdded] = useState(false);
  const state = useInvitationsStore((s) => s.byProject[projectId]);
  const members = useMembersStore((s) => s.byRepository[projectId]);
  const search = useInvitationsStore((s) => s.search);
  const add = useMembersStore((s) => s.add);
  useEffect(() => {
    void search(projectId, "");
  }, [projectId, search]);
  return (
    <div className="space-y-3">
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setSearched(query.trim());
          setAdded(false);
          void search(projectId, query);
        }}
      >
        <div className="min-w-48 flex-1">
          <Input
            name="member-search"
            label={t("invitations.addAnExistingAccount")}
            placeholder={t("invitations.usernameOrEmail")}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSearched("");
              void search(projectId, "");
            }}
            minLength={2}
            maxLength={100}
          />
        </div>
        <Button
          type="submit"
          size="sm"
          variant="secondary"
          disabled={query.trim().length < 2 || members?.busy}
          loading={state?.searching}
        >
          {t("invitations.search")}
        </Button>
      </form>
      {state?.searchError && (
        <ErrorMessage message={state.searchError} onRetry={() => search(projectId, query)} />
      )}
      {state?.searching && <Spinner />}
      {members?.error && <ErrorMessage message={members.error} />}
      {added && (
        <p role="status" className="text-sm">
          {t("invitations.memberAdded")}
        </p>
      )}
      {searched && !state?.searching && !state?.searchError && !state?.users.length && (
        <p role="status" className="text-xs text-muted-foreground">
          {t("invitations.accountNotFoundSwitchToByEmail")}
        </p>
      )}
      {!!state?.users.length && (
        <ul className="divide-y rounded-md border">
          {state.users.map((user) => {
            const active = members?.members.some(
              (member) => member.userId === user.id && member.isActive,
            );
            return (
              <li key={user.id} className="flex items-center justify-between gap-3 px-3 py-2">
                <div className="min-w-0 text-sm">
                  <p className="break-words">
                    {user.displayName ||
                      user.name ||
                      user.login ||
                      t("invitations.kanbangitAccount")}
                  </p>
                  {user.email && (
                    <p className="break-all text-xs text-muted-foreground">{user.email}</p>
                  )}
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={active || members?.busy || members?.loading || !!members?.error}
                  onClick={async () => {
                    setAdded(false);
                    if (await add(projectId, user.id)) setAdded(true);
                  }}
                >
                  {active ? t("invitations.joined") : t("invitations.add")}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
