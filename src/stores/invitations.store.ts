"use client";
import { create } from "zustand";
import { invitationService } from "@/services/invitation.service";
import type { ProjectInvitation, SearchUser } from "@/types/invitation.types";
import { getErrorMessage } from "@/utils";
interface Entry {
  data: ProjectInvitation[];
  users: SearchUser[];
  searching: boolean;
  searchError: string | null;
  loading: boolean;
  busy: boolean;
  error: string | null;
}
interface Store {
  byProject: Record<string, Entry>;
  load: (id: string) => Promise<void>;
  search: (id: string, q: string) => Promise<void>;
  create: (id: string, email: string) => Promise<boolean>;
  revoke: (id: string, invitationId: string) => Promise<boolean>;
  resend: (id: string, invitationId: string) => Promise<boolean>;
  accept: (id: string, invitationId: string, token: string) => Promise<boolean>;
}
const empty = (): Entry => ({
  data: [],
  users: [],
  searching: false,
  searchError: null,
  loading: false,
  busy: false,
  error: null,
});
const searches = new Map<string, number>();
const loads = new Map<string, number>();
export const useInvitationsStore = create<Store>((set, get) => {
  const update = (id: string, patch: Partial<Entry>) =>
    set((s) => ({
      byProject: { ...s.byProject, [id]: { ...empty(), ...s.byProject[id], ...patch } },
    }));
  const mutate = async (id: string, operation: () => Promise<unknown>, refresh: boolean) => {
    if (get().byProject[id]?.busy) return false;
    update(id, { busy: true, error: null });
    try {
      await operation();
      if (refresh) await get().load(id);
      return true;
    } catch (error) {
      update(id, { error: getErrorMessage(error) });
      return false;
    } finally {
      update(id, { busy: false });
    }
  };
  return {
    byProject: {},
    load: async (id) => {
      const version = (loads.get(id) ?? 0) + 1;
      loads.set(id, version);
      update(id, { loading: true, error: null });
      try {
        const data = await invitationService.list(id);
        if (loads.get(id) === version) update(id, { data, loading: false });
      } catch (error) {
        if (loads.get(id) === version)
          update(id, { error: getErrorMessage(error), loading: false });
      }
    },
    search: async (id, q) => {
      const version = (searches.get(id) ?? 0) + 1;
      searches.set(id, version);
      update(id, { users: [], searching: !!q.trim(), searchError: null });
      if (!q.trim()) return;
      try {
        const users = await invitationService.searchUsers(id, q.trim());
        if (searches.get(id) === version) update(id, { users, searching: false });
      } catch (error) {
        if (searches.get(id) === version)
          update(id, { searching: false, searchError: getErrorMessage(error) });
      }
    },
    create: (id, email) => mutate(id, () => invitationService.create(id, email), true),
    revoke: (id, invitationId) =>
      mutate(id, () => invitationService.revoke(id, invitationId), true),
    resend: (id, invitationId) =>
      mutate(id, () => invitationService.resend(id, invitationId), true),
    accept: (id, invitationId, token) =>
      mutate(id, () => invitationService.accept(id, invitationId, token), false),
  };
});
