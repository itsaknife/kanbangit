"use client";
import { create } from "zustand";
import { teamService } from "@/services/team.service";
import type { Team, TeamPayload } from "@/types/team.types";
import { getErrorMessage } from "@/utils";
interface Entry {
  data: Team[];
  loading: boolean;
  busy: boolean;
  loaded: boolean;
  error: string | null;
}
interface Store {
  byProject: Record<string, Entry>;
  load: (id: string) => Promise<void>;
  save: (id: string, teamId: string | null, payload: TeamPayload) => Promise<boolean>;
  remove: (id: string, teamId: string) => Promise<boolean>;
  setMembers: (id: string, teamId: string, memberIds: string[]) => Promise<boolean>;
}
const empty = (): Entry => ({ data: [], loading: false, busy: false, loaded: false, error: null });
const versions = new Map<string, number>();
export const useTeamsStore = create<Store>((set, get) => {
  const update = (id: string, patch: Partial<Entry>) =>
    set((s) => ({
      byProject: { ...s.byProject, [id]: { ...empty(), ...s.byProject[id], ...patch } },
    }));
  const mutate = async (id: string, operation: () => Promise<unknown>) => {
    if (get().byProject[id]?.busy) return false;
    update(id, { busy: true, error: null });
    try {
      await operation();
      await get().load(id);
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
      const version = (versions.get(id) ?? 0) + 1;
      versions.set(id, version);
      update(id, { loading: true, error: null });
      try {
        const data = await teamService.list(id);
        if (versions.get(id) === version) update(id, { data, loading: false, loaded: true });
      } catch (error) {
        if (versions.get(id) === version)
          update(id, { loading: false, error: getErrorMessage(error) });
      }
    },
    save: (id, teamId, payload) =>
      mutate(id, () =>
        teamId ? teamService.update(id, teamId, payload) : teamService.create(id, payload),
      ),
    remove: (id, teamId) => mutate(id, () => teamService.remove(id, teamId)),
    setMembers: (id, teamId, memberIds) =>
      mutate(id, () => teamService.setMembers(id, teamId, memberIds)),
  };
});
