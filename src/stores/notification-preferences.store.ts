"use client";
import { create } from "zustand";
import { notificationPreferencesService } from "@/services/notification-preferences.service";
import type { NotificationPreferences } from "@/types/notification.types";
import { getErrorMessage } from "@/utils";
interface Entry {
  data?: NotificationPreferences;
  loading: boolean;
  saving: boolean;
  error: string | null;
}
interface Store {
  byProject: Record<string, Entry>;
  load: (id: string) => Promise<void>;
  save: (id: string, payload: NotificationPreferences) => Promise<boolean>;
}
const versions = new Map<string, number>();
export const useNotificationPreferencesStore = create<Store>((set, get) => {
  const update = (id: string, patch: Partial<Entry>) =>
    set((s) => ({
      byProject: {
        ...s.byProject,
        [id]: { ...(s.byProject[id] ?? { loading: false, saving: false, error: null }), ...patch },
      },
    }));
  return {
    byProject: {},
    load: async (id) => {
      const version = (versions.get(id) ?? 0) + 1;
      versions.set(id, version);
      update(id, { loading: true, error: null });
      try {
        const data = await notificationPreferencesService.get(id);
        if (versions.get(id) === version) update(id, { data, loading: false });
      } catch (error) {
        if (versions.get(id) === version)
          update(id, { loading: false, error: getErrorMessage(error) });
      }
    },
    save: async (id, payload) => {
      if (get().byProject[id]?.saving) return false;
      // Invalidate a pending GET so it cannot overwrite the saved preferences.
      versions.set(id, (versions.get(id) ?? 0) + 1);
      update(id, { saving: true, loading: false, error: null });
      try {
        const data = await notificationPreferencesService.update(id, payload);
        update(id, { data, saving: false });
        return true;
      } catch (error) {
        update(id, { saving: false, error: getErrorMessage(error) });
        return false;
      }
    },
  };
});
