"use client";
import { create } from "zustand";
import { accountDeletionService } from "@/services/account-deletion.service";
import { getErrorMessage } from "@/utils";
import type { AccountDeletionProject, DeleteAccountPayload } from "@/types/account-deletion.types";
export const useAccountDeletionStore = create<{
  projects: AccountDeletionProject[];
  loading: boolean;
  loaded: boolean;
  busy: boolean;
  error: string | null;
  load: () => Promise<void>;
  remove: (payload: DeleteAccountPayload) => Promise<boolean>;
}>((set, get) => ({
  projects: [],
  loading: false,
  loaded: false,
  busy: false,
  error: null,
  load: async () => {
    if (get().loading || get().busy) return;
    set({ loading: true, loaded: false, projects: [], error: null });
    try {
      set({ projects: await accountDeletionService.plan(), loaded: true });
    } catch (error) {
      set({ error: getErrorMessage(error) });
    } finally {
      set({ loading: false });
    }
  },
  remove: async (payload) => {
    if (get().busy || !get().loaded) return false;
    set({ busy: true, error: null });
    try {
      await accountDeletionService.remove(payload);
      set({ loaded: false, projects: [] });
      return true;
    } catch (error) {
      set({ error: getErrorMessage(error), loaded: false });
      return false;
    } finally {
      set({ busy: false });
    }
  },
}));
