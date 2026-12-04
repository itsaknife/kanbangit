"use client";
import { create } from "zustand";
import { repositoryService } from "@/services";
import { invitationService } from "@/services/invitation.service";
import { useRepositoriesStore } from "./repositories.store";
import type { RepositoryMember, IssueDeletePermissionChange } from "@/types/repository.types";
import { getErrorMessage } from "@/utils";
interface Entry {
  members: RepositoryMember[];
  canManage: boolean;
  loading: boolean;
  busy: boolean;
  error: string | null;
}
interface Store {
  setIssueDeletePermissions: (
    id: string,
    changes: IssueDeletePermissionChange[],
  ) => Promise<boolean>;
  byRepository: Record<string, Entry>;
  fetch: (id: string) => Promise<void>;
  sync: (id: string) => Promise<void>;
  transfer: (id: string, memberId: string, confirmation: string) => Promise<boolean>;
  add: (id: string, userId: string) => Promise<boolean>;
  remove: (id: string, memberId: string) => Promise<boolean>;
  leave: (id: string) => Promise<boolean>;
}
const empty = (): Entry => ({
  members: [],
  canManage: false,
  loading: false,
  busy: false,
  error: null,
});
const versions = new Map<string, number>();
export const useMembersStore = create<Store>((set, get) => {
  const update = (id: string, data: Partial<Entry>) =>
    set((s) => ({
      byRepository: { ...s.byRepository, [id]: { ...empty(), ...s.byRepository[id], ...data } },
    }));
  const mutate = async (id: string, operation: () => Promise<unknown>, leave = false) => {
    if (get().byRepository[id]?.busy) return false;
    update(id, { busy: true, error: null });
    try {
      await operation();
      if (leave) {
        update(id, { members: [], canManage: false });
        useRepositoriesStore.setState((s) => ({
          repositories: s.repositories.filter((p) => p.id !== id),
          details: Object.fromEntries(Object.entries(s.details).filter(([key]) => key !== id)),
        }));
      } else await get().fetch(id);
      return true;
    } catch (error) {
      update(id, { error: getErrorMessage(error) });
      return false;
    } finally {
      update(id, { busy: false });
    }
  };
  return {
    byRepository: {},
    setIssueDeletePermissions: async (id, changes) => {
      if (get().byRepository[id]?.busy || !changes.length) return false;
      update(id, { busy: true, error: null });
      try {
        const members = await repositoryService.setIssueDeletePermissions(id, changes);
        versions.set(id, (versions.get(id) ?? 0) + 1);
        update(id, { members, loading: false, error: null });
        return true;
      } catch (error) {
        update(id, { error: getErrorMessage(error) });
        return false;
      } finally {
        update(id, { busy: false });
      }
    },
    add: (id, userId) => mutate(id, () => invitationService.addMember(id, userId)),
    remove: (id, memberId) => mutate(id, () => invitationService.removeMember(id, memberId)),
    leave: (id) => mutate(id, () => invitationService.leave(id), true),
    fetch: async (id) => {
      const version = (versions.get(id) ?? 0) + 1;
      versions.set(id, version);
      update(id, { loading: true, error: null });
      try {
        const [members, repo] = await Promise.all([
          repositoryService.getMembers(id),
          repositoryService.getById(id),
        ]);
        if (versions.get(id) === version)
          update(id, { members, canManage: repo.canManage, loading: false });
      } catch (error) {
        if (versions.get(id) === version)
          update(id, { error: getErrorMessage(error), loading: false });
      }
    },
    sync: async (id) => {
      update(id, { busy: true, error: null });
      try {
        await repositoryService.syncMembers(id);
        await get().fetch(id);
      } catch (error) {
        update(id, { error: getErrorMessage(error) });
      } finally {
        update(id, { busy: false });
      }
    },
    transfer: async (id, memberId, confirmation) => {
      if (get().byRepository[id]?.busy) return false;
      update(id, { busy: true, error: null });
      try {
        await repositoryService.transferOwner(id, memberId, confirmation);
        versions.set(id, (versions.get(id) ?? 0) + 1);
        update(id, { canManage: false });
        useRepositoriesStore.setState((s) => ({
          repositories: s.repositories.map((repo) =>
            repo.id === id ? { ...repo, canManage: false } : repo,
          ),
          details: {
            ...s.details,
            ...(s.details[id]?.data
              ? { [id]: { ...s.details[id], data: { ...s.details[id].data, canManage: false } } }
              : {}),
          },
        }));
        await useRepositoriesStore.getState().fetchRepository(id, true);
        await get().fetch(id);
        return true;
      } catch (error) {
        update(id, { error: getErrorMessage(error) });
        return false;
      } finally {
        update(id, { busy: false });
      }
    },
  };
});
