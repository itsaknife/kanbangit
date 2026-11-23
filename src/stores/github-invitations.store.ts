"use client";
import { create } from "zustand";
import { githubInvitationService } from "@/services/github-invitation.service";
import type { GithubInvitation, GithubInviteResult } from "@/types/github-invitation.types";
import { getErrorMessage } from "@/utils";
interface Entry {
  data: GithubInvitation[];
  loading: boolean;
  busy: boolean;
  error: string | null;
  actionError: string | null;
}
interface Store {
  byProject: Record<string, Entry>;
  load: (id: string) => Promise<void>;
  invite: (id: string, username: string) => Promise<GithubInviteResult | null>;
  cancel: (id: string, invitationId: number) => Promise<boolean>;
}
const empty = (): Entry => ({
  data: [],
  loading: false,
  busy: false,
  error: null,
  actionError: null,
});
export const useGithubInvitationsStore = create<Store>((set, get) => {
  const versions = new Map<string, number>();
  const update = (id: string, patch: Partial<Entry>) =>
    set((s) => ({
      byProject: { ...s.byProject, [id]: { ...empty(), ...s.byProject[id], ...patch } },
    }));
  const invalidate = (id: string) => versions.set(id, (versions.get(id) ?? 0) + 1);
  return {
    byProject: {},
    load: async (id) => {
      invalidate(id);
      const version = versions.get(id);
      update(id, { loading: true, error: null });
      try {
        const data = await githubInvitationService.list(id);
        if (versions.get(id) === version) update(id, { data, loading: false });
      } catch (error) {
        if (versions.get(id) === version)
          update(id, { loading: false, error: getErrorMessage(error) });
      }
    },
    invite: async (id, username) => {
      if (get().byProject[id]?.busy) return null;
      update(id, { busy: true, actionError: null });
      try {
        const result = await githubInvitationService.invite(id, username.trim());
        invalidate(id);
        const entry = get().byProject[id];
        const invitation = result.invitation;
        update(id, {
          data: invitation
            ? [...entry.data.filter((row) => row.id !== invitation.id), invitation]
            : entry.data.filter(
                (row) => row.login?.toLowerCase() !== username.trim().toLowerCase(),
              ),
          loading: false,
        });
        return result;
      } catch (error) {
        update(id, { actionError: getErrorMessage(error) });
        return null;
      } finally {
        update(id, { busy: false });
      }
    },
    cancel: async (id, invitationId) => {
      if (get().byProject[id]?.busy) return false;
      update(id, { busy: true, actionError: null });
      try {
        await githubInvitationService.cancel(id, invitationId);
        invalidate(id);
        update(id, {
          data: get().byProject[id].data.filter((row) => row.id !== invitationId),
          loading: false,
        });
        return true;
      } catch (error) {
        update(id, { actionError: getErrorMessage(error) });
        return false;
      } finally {
        update(id, { busy: false });
      }
    },
  };
});
