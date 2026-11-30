"use client";
import { create } from "zustand";
import { notificationService } from "@/services/notification.service";
import type { MentionNotification } from "@/types/collaboration.types";
import { getErrorMessage } from "@/utils";
interface Store {
  projectId?: string;
  counts: Record<string, number>;
  countsError: string | null;
  loadCounts: () => Promise<void>;
  data: MentionNotification[];
  unreadCount: number;
  loading: boolean;
  error: string | null;
  deleting: boolean;
  remove: (ids?: string[], single?: boolean) => Promise<boolean>;
  load: (projectId?: string) => Promise<void>;
  read: (id: string) => Promise<void>;
  readAll: () => Promise<void>;
}
let version = 0;
let countVersion = 0;
export const useNotificationsStore = create<Store>((set, get) => ({
  counts: {},
  countsError: null,
  loadCounts: async () => {
    const request = ++countVersion;
    try {
      const counts = await notificationService.counts();
      if (request === countVersion) set({ counts, countsError: null });
    } catch (error) {
      if (request === countVersion) set({ counts: {}, countsError: getErrorMessage(error) });
    }
  },
  data: [],
  unreadCount: 0,
  loading: false,
  error: null,
  deleting: false,
  remove: async (ids, single = false) => {
    if (get().deleting || (ids !== undefined && ids.length === 0)) return false;
    set({ deleting: true, error: null });
    const scope = get().projectId;
    try {
      if (single && ids?.length === 1) await notificationService.remove(ids[0]);
      else await notificationService.removeMany(ids, scope);
      if (get().projectId !== scope) return true;
      // Invalidate any poll started before the mutation so deleted rows cannot reappear.
      version++;
      const previous = get().data;
      const removed = previous.filter((n) => ids === undefined || ids.includes(n.id));
      set({
        data: previous.filter((n) => !removed.includes(n)),
        unreadCount: Math.max(0, get().unreadCount - removed.filter((n) => !n.readAt).length),
      });
      await get().load(scope);
      if (scope) void get().loadCounts();
      return true;
    } catch (error) {
      set({ error: getErrorMessage(error) });
      return false;
    } finally {
      set({ deleting: false });
    }
  },
  load: async (projectId = get().projectId) => {
    const request = ++version;
    set({
      loading: true,
      error: null,
      projectId,
      ...(projectId !== get().projectId ? { data: [], unreadCount: 0 } : {}),
    });
    try {
      const result = await notificationService.list(projectId);
      if (request === version) set({ ...result, loading: false });
    } catch (error) {
      if (request === version)
        set({ data: [], unreadCount: 0, error: getErrorMessage(error), loading: false });
    }
  },
  read: async (id) => {
    const scope = get().projectId;
    await notificationService.read(id);
    if (get().projectId === scope) await get().load(scope);
    if (scope) void get().loadCounts();
  },
  readAll: async () => {
    const scope = get().projectId;
    await notificationService.readAll(scope);
    if (get().projectId === scope) await get().load(scope);
    if (scope) void get().loadCounts();
  },
}));
