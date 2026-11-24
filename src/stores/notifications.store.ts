"use client";
import { create } from "zustand";
import { notificationService } from "@/services/notification.service";
import type { MentionNotification } from "@/types/collaboration.types";
import { getErrorMessage } from "@/utils";
interface Store {
  data: MentionNotification[];
  unreadCount: number;
  loading: boolean;
  error: string | null;
  deleting: boolean;
  remove: (ids?: string[], single?: boolean) => Promise<boolean>;
  load: () => Promise<void>;
  read: (id: string) => Promise<void>;
  readAll: () => Promise<void>;
}
let version = 0;
export const useNotificationsStore = create<Store>((set, get) => ({
  data: [],
  unreadCount: 0,
  loading: false,
  error: null,
  deleting: false,
  remove: async (ids, single = false) => {
    if (get().deleting || (ids !== undefined && ids.length === 0)) return false;
    set({ deleting: true, error: null });
    try {
      if (single && ids?.length === 1) await notificationService.remove(ids[0]);
      else await notificationService.removeMany(ids);
      // Invalidate any poll started before the mutation so deleted rows cannot reappear.
      version++;
      const previous = get().data;
      const removed = previous.filter((n) => ids === undefined || ids.includes(n.id));
      set({
        data: previous.filter((n) => !removed.includes(n)),
        unreadCount: Math.max(0, get().unreadCount - removed.filter((n) => !n.readAt).length),
      });
      await get().load();
      return true;
    } catch (error) {
      set({ error: getErrorMessage(error) });
      return false;
    } finally {
      set({ deleting: false });
    }
  },
  load: async () => {
    const request = ++version;
    set({ loading: true, error: null });
    try {
      const result = await notificationService.list();
      if (request === version) set({ ...result, loading: false });
    } catch (error) {
      if (request === version)
        set({ data: [], unreadCount: 0, error: getErrorMessage(error), loading: false });
    }
  },
  read: async (id) => {
    await notificationService.read(id);
    await get().load();
  },
  readAll: async () => {
    await notificationService.readAll();
    await get().load();
  },
}));
